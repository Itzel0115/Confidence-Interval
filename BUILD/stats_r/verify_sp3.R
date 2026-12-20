# =============================================================================
# verify_sp3.R — SP3《潮線賭桌》／CH3《潮線》Base R 4.3.1 獨立重算與交叉比對
#
# 只用 Base R（不依賴任何外掛套件）。以固定牌盒（主賭廳 seed 22773、藍廳 seed 116281，
# 牌序取自 V2 SP3 §3.2；只需點數）獨立重演主賭廳 21 手、藍廳 12 回合（努兒看牌頂兩張、F7 信念更新），
# 以 binom.test、chisq.test、lm、rstandard 重算 R1–R6 參考值，讀取 table_audit.csv 與 blue12_ref.csv，
# 並與 BUILD/stats_py/sp3_py_check.csv 逐列比對（通過門檻：max_abs_diff < 1e-12）。
#
# 用法：Rscript BUILD/stats_r/verify_sp3.R
#
# 狀態（2026-12-14，第二輪第一批之後；計算與通過門檻未改）：
#   現役：兩副固定牌盒與重演、不放回條件機率、結算規則、注碼分級、凱利封閉解、藍廳 12 回合參考局。
#   歷史：R1 固定題、R3 binom.test、R4 chisq.test、R5 lm／rstandard（table_audit.csv）、R6 累積概似比、
#         藍廳 Poisson-binomial 尾機率與 F7 努兒模型。這些題目已移出遊戲主線，參考值留作紀錄，仍照常重算比對。
#   不在本檔：第三章現役的「我的程式」與藍廳逐手紀錄 blue_hands（數字隨玩家牌局而變，以匯出的 sp3_session.R 重跑核對）。
#   詳見 BUILD/stats_r/README_R.md。
# =============================================================================

options(warn = 2, digits = 17, stringsAsFactors = FALSE)

get_script_dir <- function() {
  args <- commandArgs(trailingOnly = FALSE)
  f <- sub("^--file=", "", args[grep("^--file=", args)])
  if (length(f) == 1) return(dirname(normalizePath(f)))
  getwd()
}
script_dir <- get_script_dir()
build_dir  <- dirname(script_dir)
py_csv     <- file.path(build_dir, "stats_py", "sp3_py_check.csv")
r_csv      <- file.path(script_dir, "sp3_r_check.csv")
cross_csv  <- file.path(script_dir, "sp3_cross_check.csv")
audit_csv  <- file.path(script_dir, "table_audit.csv")
blue_csv   <- file.path(script_dir, "blue12_ref.csv")
TOL        <- 1e-12

rows <- list()
add <- function(section, key, val) {
  rows[[length(rows) + 1]] <<- data.frame(section = section, key = key, r_value = as.numeric(val))
}

# ---- 0. 固定牌盒（點數，由上而下） -------------------------------------------
MAIN_DECK <- c(2, 4, 1, 1, 7, 3, 4, 5, 7, 5, 4, 3, 6, 8, 7, 8, 2, 3, 2, 3, 4, 8, 9, 5, 9, 6, 6, 8, 5, 1, 2, 7, 9, 9, 1, 6)
BLUE_DECK <- c(5, 3, 5, 7, 1, 4, 6, 3, 1, 7, 9, 6, 7, 6, 3, 9, 5, 2, 2, 3, 9, 4, 2, 8, 7, 6, 4, 8, 4, 1, 1, 8, 5, 9, 2, 8)
stopifnot(all(tabulate(MAIN_DECK, 9) == 4), all(tabulate(BLUE_DECK, 9) == 4))

PLAYABLE <- c(3, 4, 8, 11, 13, 14, 15, 18, 20, 21, 22)

# ---- 1. 主賭廳公式 F1–F5 ------------------------------------------------------
probs <- function(t, cnt) {
  n <- sum(cnt)
  c(up = sum(cnt[seq_len(9) > t]) / n, dn = sum(cnt[seq_len(9) < t]) / n, tie = cnt[t] / n)
}
mult <- function(kind, t) if (kind == "UP") (t - 1) / (9 - t) else if (kind == "DOWN") (9 - t) / (t - 1) else 10
evs <- function(t, cnt) {
  p <- probs(t, cnt)
  c(UP = p[["up"]] * mult("UP", t) - p[["dn"]] - 0.5 * p[["tie"]],
    DOWN = p[["dn"]] * mult("DOWN", t) - p[["up"]] - 0.5 * p[["tie"]],
    TIE = 11 * p[["tie"]] - 1)
}
# Kelly：g'(f) = 0 的二次方程 q2 f^2 + q1 f + q0 = 0，取 (0, 1) 內的根（數值穩定式）
kelly <- function(kind, t, cnt) {
  p <- probs(t, cnt)
  if (kind == "TIE") { v <- (11 * p[["tie"]] - 1) / 10; return(if (v > 0) v else 0) }
  pw <- if (kind == "UP") p[["up"]] else p[["dn"]]
  pl <- if (kind == "UP") p[["dn"]] else p[["up"]]
  m <- mult(kind, t)
  A <- pw * m; B <- p[["tie"]] / 2; C <- pl
  q0 <- A - B - C
  if (q0 <= 0) return(0)
  if (B == 0 && C == 0) return(1)
  q1 <- -1.5 * A - B * (m - 1) - C * (m - 0.5)
  q2 <- 0.5 * A + B * m + C * m / 2
  2 * q0 / (-q1 + sqrt(q1 * q1 - 4 * q2 * q0))
}
tier_of <- function(f) if (f <= 0) "min" else if (f < 0.10) "small" else if (f < 0.30) "mid" else "big"
bet_amount <- function(tier, bank) {
  pct <- c(small = 5, mid = 15, big = 30)
  amt <- if (tier == "min") 100 else max(100, (bank * pct[[tier]]) %/% 100 %/% 100 * 100)
  min(amt, 5000, bank)
}
recommend <- function(t, cnt, bank) {
  fs <- c(UP = kelly("UP", t, cnt), DOWN = kelly("DOWN", t, cnt), TIE = kelly("TIE", t, cnt))
  best <- names(fs)[which.max(fs)]
  if (fs[[best]] <= 0) {
    ev <- evs(t, cnt)
    kind <- if (ev[["UP"]] > ev[["DOWN"]]) "UP" else "DOWN"
    return(list(kind = kind, amount = bet_amount("min", bank), fs = fs))
  }
  list(kind = best, amount = bet_amount(tier_of(fs[[best]]), bank), fs = fs)
}
# 結算（整數運算）：漲退贏 floor(注 x 賠率, 10)；遇平潮輸一半；平潮注開平贏 10 倍
settle <- function(kind, t, card, stake) {
  if (kind == "TIE") return(if (card == t) stake * 10 else -stake)
  if (card == t) return(-(stake %/% 2))
  won <- if (kind == "UP") card > t else card < t
  if (!won) return(-stake)
  num <- if (kind == "UP") t - 1 else 9 - t
  den <- if (kind == "UP") 9 - t else t - 1
  (stake * num) %/% den %/% 10 * 10
}

run_main <- function(overrides = list()) {
  deck <- MAIN_DECK
  cnt <- rep(4, 9)
  tide <- deck[1]; deck <- deck[-1]; cnt[tide] <- cnt[tide] - 1
  hand <- 0; bank <- 5000; reached <- 0
  out <- list()
  while (hand < 24 && bank >= 100 && bank < 20000) {
    t <- tide
    if (t == 1 || t == 9) { tide <- deck[1]; deck <- deck[-1]; cnt[tide] <- cnt[tide] - 1; next }
    hand <- hand + 1
    before <- cnt
    rec <- recommend(t, before, bank)
    key <- as.character(hand)
    if (hand <= 2) { kind <- "UP"; amt <- 100 }
    else if ((hand %in% PLAYABLE) && !is.null(overrides[[key]])) { kind <- overrides[[key]][[1]]; amt <- overrides[[key]][[2]] }
    else { kind <- rec$kind; amt <- rec$amount }
    amt <- max(100, min(amt, 5000, bank))
    card <- deck[1]; deck <- deck[-1]
    net <- settle(kind, t, card, amt)
    bank <- bank + net
    cnt[card] <- cnt[card] - 1
    p <- probs(t, before)
    win <- if (kind == "TIE") card == t else if (kind == "UP") card > t else card < t
    pwin <- if (kind == "TIE") p[["tie"]] else if (kind == "UP") p[["up"]] else p[["dn"]]
    out[[hand]] <- list(t = t, cnt = before, p = p, ev = evs(t, before), fs = rec$fs, amt = amt, net = net,
                        bank = bank, win = win, pwin = pwin)
    tide <- card
    if (bank >= 20000 && reached == 0) reached <- hand
  }
  list(hands = out, final = bank, reached = reached)
}

main <- run_main()
for (i in seq_along(main$hands)) {
  h <- main$hands[[i]]
  k <- sprintf("H%02d", i)
  add("main", paste0(k, ".p_up"), h$p[["up"]])
  add("main", paste0(k, ".p_down"), h$p[["dn"]])
  add("main", paste0(k, ".p_tie"), h$p[["tie"]])
  add("main", paste0(k, ".ev_up"), h$ev[["UP"]])
  add("main", paste0(k, ".ev_down"), h$ev[["DOWN"]])
  add("main", paste0(k, ".ev_tie"), h$ev[["TIE"]])
  add("main", paste0(k, ".f_up"), h$fs[["UP"]])
  add("main", paste0(k, ".f_down"), h$fs[["DOWN"]])
  add("main", paste0(k, ".f_tie"), h$fs[["TIE"]])
  add("main", paste0(k, ".bet_amt"), h$amt)
  add("main", paste0(k, ".net"), h$net)
  add("main", paste0(k, ".bank"), h$bank)
}
add("main", "final", main$final)
add("main", "reached_hand", main$reached)
stopifnot(main$final == 22930, main$reached == 21)

# ---- 「我的程式」第三段（第 11 手）：押很多手以後，籌碼平均每手變成幾倍 ----------------
# 玩家程式的寫法：向量的次方與 which.max，不用 log()。押退、押平潮同一套；^hands_left＝照這樣押到最後一手
stake_tiers <- function(bank) sort(unique(sapply(c("min", "small", "mid", "big"), bet_amount, bank = bank)))
h11 <- main$hands[[11]]
bank <- main$hands[[10]]$bank
tide <- h11$t
stakes <- stake_tiers(bank)
hands_left <- 25 - 11
p_up <- h11$p[["up"]]; p_down <- h11$p[["dn"]]; p_tie <- h11$p[["tie"]]
win_pay <- floor(stakes * (tide - 1) / (10 * (9 - tide))) * 10
up_win  <- 1 + win_pay / bank
up_half <- 1 - (stakes / 2) / bank
up_lose <- 1 - stakes / bank
up_times <- up_win^p_up * up_half^p_tie * up_lose^p_down
best <- stakes[which.max(up_times)]
down_pay <- floor(stakes * (9 - tide) / (10 * (tide - 1))) * 10
down_times <- (1 + down_pay / bank)^p_down * (1 - (stakes / 2) / bank)^p_tie * (1 - stakes / bank)^p_up
tie_times <- (1 + 10 * stakes / bank)^p_tie * (1 - stakes / bank)^(1 - p_tie)
st <- list(up_net = p_up * win_pay - p_tie * stakes / 2 - p_down * stakes,
           tie_net = p_tie * 10 * stakes - (1 - p_tie) * stakes,
           up_times = up_times, down_times = down_times, tie_times = tie_times,
           up_final = up_times^hands_left, down_final = down_times^hands_left, tie_final = tie_times^hands_left)
for (i in seq_along(stakes)) for (f in names(st)) add("stake", sprintf("H11.s%d.%s", stakes[i], f), st[[f]][i])
add("stake", "H11.best", best)
stopifnot(tide == 6, bank == 4720, all(stakes == c(100, 200, 700, 1400)), best == 700,
          all(round(st$up_final, 4) == c(1.0546, 1.1148, 1.2458, 1.0074)),
          all(round(st$tie_final, 4) == c(1.0944, 1.1253, 0.7457, 0.1708)),
          all(round(st$down_final, 4) == c(0.9297, 0.8609, 0.5494, 0.2374)))

branches <- list(h8B = list("8" = list("DOWN", 300)), h8C = list("8" = list("DOWN", 1000)),
                 h20_skip = list("20" = list("DOWN", 100)), h20_oscar = list("20" = list("UP", 500)))
for (nm in names(branches)) {
  b <- run_main(branches[[nm]])
  add("branch", paste0(nm, ".final"), b$final)
  add("branch", paste0(nm, ".reached_hand"), b$reached)
}

# ---- 2. 藍廳 12 回合：努兒看牌頂兩張＋F7 信念更新 ----------------------------
in_side <- function(call, t, x) if (call == "UP") x > t else x < t
susp_inc <- function(w, n) {
  if (100 * w >= 55 * n) -4 else if (100 * w >= 40 * n) 0 else if (100 * w >= 30 * n) 6 else if (100 * w >= 20 * n) 12 else 25
}
free_belief <- function(cnt) cnt / sum(cnt)
stakes <- c(rep(1000, 4), rep(2000, 4), rep(3000, 4))

run_blue <- function() {
  deck <- BLUE_DECK
  cnt <- rep(4, 9)
  tide <- deck[1]; deck <- deck[-1]; cnt[tide] <- cnt[tide] - 1
  b <- free_belief(cnt)
  r <- 0; cum <- 0; susp <- 0; lr <- 1
  res <- list()
  while (r < 12) {
    t <- tide
    if (t == 1 || t == 9) { tide <- deck[1]; deck <- deck[-1]; cnt[tide] <- cnt[tide] - 1; b <- free_belief(cnt); next }
    r <- r + 1
    before <- cnt
    n <- sum(before)
    up <- sum(before[seq_len(9) > t]); dn <- sum(before[seq_len(9) < t])
    call <- if (up < dn) "UP" else "DOWN"        # 參考局：喊較弱的一邊（相等喊退）
    Wset <- sapply(seq_len(9), function(x) in_side(call, t, x))
    w <- sum(before[Wset])
    p_call <- w / n
    q <- sum(b[Wset]) + sum(b[!Wset]) * w / (n - 1)
    pos <- if (in_side(call, t, deck[1])) 1 else if (in_side(call, t, deck[2])) 2 else 1
    d <- deck[pos]; deck <- deck[-pos]
    win <- in_side(call, t, d)
    cum <- cum + if (win) stakes[r] else -stakes[r]
    susp <- max(0, min(100, susp + susp_inc(w, n)))
    lr <- lr * if (win) q / p_call else (1 - q) / (1 - p_call)
    c2 <- before; c2[d] <- c2[d] - 1
    if (win) {
      wa <- b[d]
      dist_a <- c2 / sum(c2)
      notw <- ifelse(Wset, 0, b)
      wb <- sum(notw) * before[d] / (n - 1)
      dist_b <- if (sum(notw) > 0) notw / sum(notw) else rep(0, 9)
      mix <- wa * dist_a + wb * dist_b
      b <- mix / sum(mix)
    } else {
      nb <- ifelse(Wset, 0, c2)
      b <- if (sum(nb) > 0) nb / sum(nb) else free_belief(c2)
    }
    cnt <- c2
    res[[r]] <- list(t = t, call = call, w = w, n = n, p_call = p_call, q = q, card = d, pos = pos, win = win,
                     cum = cum, susp = susp, lr = lr, cnt = before)
    tide <- d
  }
  res
}

blue <- run_blue()
for (i in seq_along(blue)) {
  x <- blue[[i]]
  k <- sprintf("R%02d", i)
  add("blue", paste0(k, ".p_call"), x$p_call)
  add("blue", paste0(k, ".q_noor"), x$q)
  add("blue", paste0(k, ".cum_lr"), x$lr)
  add("blue", paste0(k, ".card"), x$card)
  add("blue", paste0(k, ".cum"), x$cum)
  add("blue", paste0(k, ".susp"), x$susp)
}
wins_blue <- sum(sapply(blue, function(x) x$win))
add("blue", "net", blue[[12]]$cum)
add("blue", "wins", wins_blue)
add("blue", "lr", blue[[12]]$lr)
stopifnot(blue[[12]]$cum == 14000, blue[[12]]$susp == 72, wins_blue == 9)

# 與 Python 匯出的 blue12_ref.csv 逐回合一致
ref12 <- read.csv(blue_csv, encoding = "UTF-8")
stopifnot(nrow(ref12) == 12,
          all(ref12$card == sapply(blue, `[[`, "card")),
          all(ref12$w == sapply(blue, `[[`, "w")),
          all(ref12$remain_n == sapply(blue, `[[`, "n")),
          all(ref12$deal_pos == sapply(blue, `[[`, "pos")),
          all(ref12$call == sapply(blue, `[[`, "call")))

# ---- 3. Poisson-binomial（F6） ------------------------------------------------
pb_dist <- function(ps) {
  d <- 1
  for (p in ps) d <- c(d * (1 - p), 0) + c(0, d * p)
  d
}
p_blue <- sapply(blue, `[[`, "p_call")
pb_blue <- pb_dist(p_blue)
k_vals <- 0:12
for (k in k_vals) add("pb", sprintf("pb12.k%02d", k), pb_blue[k + 1])
add("pb", "exp12", sum(p_blue))
p_pb <- sum(pb_blue[k_vals >= wins_blue])
add("pb", "tail12", p_pb)
obs8 <- sum(sapply(blue[1:8], `[[`, "win"))
pb8 <- pb_dist(p_blue[1:8])
add("pb", "tail8", sum(pb8[(0:8) >= obs8]))

# ---- 4. R3：binom.test（前 8 回合） ------------------------------------------
p_bar8 <- mean(p_blue[1:8])
bt <- binom.test(obs8, 8, p = p_bar8, alternative = "greater")
add("r3", "p_bar8", p_bar8)
add("r3", "obs8", obs8)
add("r3", "binom_p", bt$p.value)
add("r3", "conf_lo", bt$conf.int[1])

# ---- 5. R4：主賭廳 21 注公平對照 chisq.test ----------------------------------
pw_main <- sapply(main$hands, `[[`, "pwin")
w_main <- sum(sapply(main$hands, `[[`, "win"))
n_main <- length(pw_main)
p_main <- mean(pw_main)
main_obs <- c(w_main, n_main - w_main)
ct_main <- chisq.test(main_obs, p = c(p_main, 1 - p_main))
add("r4", "main_n", n_main)
add("r4", "main_wins", w_main)
add("r4", "main_exp", sum(pw_main))
add("r4", "p_main", p_main)
add("r4", "chisq_stat", unname(ct_main$statistic))
add("r4", "chisq_p", ct_main$p.value)

# ---- 6. R5：table_audit 迴歸與標準化殘差 -------------------------------------
audit <- read.csv(audit_csv, encoding = "UTF-8")
stopifnot(nrow(audit) == 12)
fit <- lm(obs_wins ~ exp_wins, data = audit)
res <- residuals(fit)
rs <- rstandard(fit)
z <- res / sd(res)
sfit <- summary(fit)
add("r5", "intercept", coef(fit)[[1]])
add("r5", "slope", coef(fit)[[2]])
add("r5", "r2", sfit$r.squared)
add("r5", "sigma", sfit$sigma)
add("r5", "outlier_idx", which.max(abs(res)))
for (i in 1:12) {
  add("r5", sprintf("res%02d", i), res[[i]])
  add("r5", sprintf("rstd%02d", i), rs[[i]])
  add("r5", sprintf("z%02d", i), z[[i]])
}

# ---- 7. 寫出與比對 ------------------------------------------------------------
r_df <- do.call(rbind, rows)
write.csv(r_df, r_csv, row.names = FALSE)

py_df <- read.csv(py_csv)
m <- merge(py_df, r_df, by = c("section", "key"), all = TRUE)
if (nrow(m) != nrow(py_df) || nrow(m) != nrow(r_df) || any(is.na(m$py_value)) || any(is.na(m$r_value))) {
  stop("Row mismatch between Python and R check tables!")
}
m$abs_diff <- abs(m$py_value - m$r_value)
m$pass <- m$abs_diff < TOL
write.csv(m, cross_csv, row.names = FALSE)

max_diff <- max(m$abs_diff)
cat(sprintf("SP3 rows compared: %d | max_abs_diff: %.3e\n", nrow(m), max_diff))
cat(sprintf("Reference: H21 bank %d | blue net %d, wins %d, susp %d | p_pb %.6f | R8 %.6f | LR %.6f\n",
            main$final, blue[[12]]$cum, wins_blue, blue[[12]]$susp, p_pb, sum(pb8[(0:8) >= obs8]), blue[[12]]$lr))
cat(sprintf("binom.test p %.6f | chisq.test p %.5f | lm %.4f / %.4f | rstandard[12] %.3f\n",
            bt$p.value, ct_main$p.value, coef(fit)[[1]], coef(fit)[[2]], rs[[12]]))
if (!all(m$pass)) {
  print(m[!m$pass, ])
  quit(status = 1)
}
cat("ALL SP3 CHECKS PASSED (max_abs_diff < 1e-12)\n")
print(sessionInfo())
