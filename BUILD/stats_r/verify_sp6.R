# =============================================================================
# verify_sp6.R ・ SP6《子午線》／CH6 Base R 4.3.1 獨立重算與交叉比對
#
# 只用 Base R（不依賴任何外掛套件），options(warn = 2)。全程為合成規則資料（V2 SP6 §3.4）。
# 讀取 BUILD/stats_py/sp6_py_check.csv：
#   * rng_6A／rng_6C／rng_6E 三段是 numpy 固定種子串流的抽樣值，作為本腳本的輸入（R 無法重現 PCG64）；
#   * 其餘每一列都由本腳本以 Base R 從公式獨立重算，再逐列比對（通過門檻 max_abs_diff < 1e-12）。
# 重算範圍：
#   6A 紅隼分數與 logit、跨線所需筆數、意外程度、462 種配置精確枚舉（崩盤、期望傷害、潰散、
#      未崩但傷害 >= 3、期望清除筆數、Pareto 前沿）、補救後崩盤機率（含 I1；I2／I3）
#   6B 參考局掃描清單、傷害與荒謬人數、過度補救（I2）
#   6C 開工延遲 d0、薩賓娜開檔順序、雙軌賽跑（兩張卡／一張卡／依分數排）、常態近似
#   6D B12 定稿表、時移 tau 0–4（步長 0.05）一對一配對曲線、Ochiai 吻合度與主峰區間
#   6E 拉普拉斯 theta、6 組 habit 三回合排名、第一回合貝氏、極小化極大 p*／V*／q*（含 R4）、
#      二十面骰分配的保證上限與對 q* 的期望、參考局三回合判定
#
# 用法：Rscript BUILD/stats_r/verify_sp6.R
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
py_csv     <- file.path(build_dir, "stats_py", "sp6_py_check.csv")
r_csv      <- file.path(script_dir, "sp6_r_check.csv")
cross_csv  <- file.path(script_dir, "sp6_cross_check.csv")
TOL        <- 1e-12

py <- read.csv(py_csv, fileEncoding = "UTF-8", colClasses = c("character", "character", "numeric"))
inp <- function(section, key) {
  v <- py$py_value[py$section == section & py$key == key]
  stopifnot(length(v) == 1)
  v
}

rows <- vector("list", 6000)
n_rows <- 0
add <- function(section, key, val) {
  n_rows <<- n_rows + 1
  rows[[n_rows]] <<- list(section = section, key = key, r_value = as.numeric(val))
}

# ---- 6A 紅隼分數與賓客 ---------------------------------------------------------
G_ALL <- c("O", "K", "D", "P", "V", "S", "R", "W")
feat <- data.frame(
  g      = G_ALL,
  gv7    = c(3, 0, 0, 0, 0, 0, 0, 0),
  trips  = c(8, 3, 12, 24, 6, 10, 15, 1),
  oneway = c(0.30, 0.10, 0.40, 0.60, 0.10, 0.20, 0.20, 0.00),
  corp   = c(1, 0, 1, 1, 1, 1, 1, 0),
  lead   = c(9, 20, 5, 2, 30, 10, 14, 40)
)
PLAN <- c("K", "D", "P", "V", "R", "W")
W8   <- c(K = 5, D = 3, P = 2, V = 3, R = 1, W = 3)
P_OK <- 0.9
THR  <- 0.80
THR_LOW <- 0.50

klogit <- function(g, k) {
  f <- feat[feat$g == g, ]
  n <- f$gv7 + k
  -4.6 + 3.2 * (n >= 1) + 1.2 * min(n, 3) + 0.10 * f$trips + 1.5 * f$oneway + 0.8 * f$corp - 0.05 * f$lead
}
kscore <- function(g, k) 1 / (1 + exp(-klogit(g, k)))
SC <- sapply(G_ALL, function(g) sapply(0:3, function(k) kscore(g, k)))  # 4 x 8，列＝0..3 筆
score_k <- function(g, k) SC[min(k, 3) + 1, g]
need_for <- function(g, thr) {
  for (k in 0:3) if (SC[k + 1, g] >= thr) return(k)
  -1
}
np_round3 <- function(x) {           # 與 Python round(x, 3) 相同（此處皆非整半）
  v <- x * 1000; f <- floor(v); d <- v - f
  r <- ifelse(d > 0.5, f + 1, ifelse(d < 0.5, f, ifelse(f %% 2 == 0, f, f + 1)))
  r / 1000
}
bits_of <- function(g) -log(np_round3(SC[1, g]), base = 2)

for (g in G_ALL) {
  for (k in 0:3) {
    add("6A_score", paste0(g, k), SC[k + 1, g])
    add("6A_logit", paste0(g, k), klogit(g, k))
  }
}
for (g in G_ALL) {
  add("6A_need80", g, need_for(g, THR))
  add("6A_need50", g, need_for(g, THR_LOW))
  add("6A_bits", g, bits_of(g))
}
for (n in 1:5) {
  add("6A_cross_K", paste0("n", n), 1 - pbinom(2, n, P_OK))
  add("6A_cross_D", paste0("n", n), 1 - pbinom(0, n, P_OK))
}

# ---- 6A 462 種配置精確枚舉 ------------------------------------------------------
allocs <- expand.grid(W = 0:5, R = 0:5, V = 0:5, P = 0:5, D = 0:5, K = 0:5)[, PLAN]
allocs <- allocs[rowSums(allocs) <= 5, ]
stopifnot(nrow(allocs) == 462)
# 與 Python itertools.product 的字典序一致：K 最外層、W 最內層
allocs <- allocs[order(allocs$K, allocs$D, allocs$P, allocs$V, allocs$R, allocs$W), ]

flag_at <- function(g, k, thr) score_k(g, k) >= thr
demo_flags <- function(ks, thr) {
  fl <- PLAN[sapply(seq_along(PLAN), function(i) flag_at(PLAN[i], ks[i], thr))]
  list(D = sum(W8[fl]), m = length(fl), fl = fl)
}
is_crash <- function(D, m) D >= 5 && m >= 2

outcomes <- function(a) {
  grid <- expand.grid(lapply(a, function(n) 0:n))
  names(grid) <- PLAN
  pr <- rep(1, nrow(grid))
  for (i in seq_along(PLAN)) pr <- pr * dbinom(grid[[i]], a[i], P_OK)
  list(ks = as.matrix(grid), p = pr)
}
plan_eval <- function(a) {
  oc <- outcomes(a)
  crash <- 0; ed <- 0; rout <- 0; near <- 0; clean <- 0
  for (j in seq_len(nrow(oc$ks))) {
    ks <- oc$ks[j, ]
    p <- oc$p[j]
    df <- demo_flags(ks, THR)
    cr <- is_crash(df$D, df$m)
    crash <- crash + p * cr
    ed <- ed + p * df$D
    rout <- rout + p * (cr && df$D >= 8)
    near <- near + p * ((!cr) && df$D >= 3)
    keep <- PLAN %in% setdiff(df$fl, "V")
    clean <- clean + p * sum(ks[keep])
  }
  c(crash = crash, exp_dmg = ed, rout = rout, near = near, clean = clean)
}
ev <- t(apply(as.matrix(allocs), 1, plan_eval))
eps <- 1e-12
front <- logical(nrow(ev))
for (i in seq_len(nrow(ev))) {
  ge <- ev[, "crash"] >= ev[i, "crash"] - eps & ev[, "exp_dmg"] >= ev[i, "exp_dmg"] - eps & ev[, "clean"] <= ev[i, "clean"] + eps
  gt <- ev[, "crash"] > ev[i, "crash"] + eps | ev[, "exp_dmg"] > ev[i, "exp_dmg"] + eps | ev[, "clean"] < ev[i, "clean"] - eps
  dom <- ge & gt
  dom[i] <- FALSE
  front[i] <- !any(dom)
}
add("6A_plan", "n_alloc", nrow(allocs))
add("6A_plan", "n_front", sum(front))
keys <- apply(as.matrix(allocs), 1, paste, collapse = "")
for (i in seq_len(nrow(ev))) {
  add("6A_crash", keys[i], ev[i, "crash"])
  add("6A_expdmg", keys[i], ev[i, "exp_dmg"])
  add("6A_rout", keys[i], ev[i, "rout"])
  add("6A_near", keys[i], ev[i, "near"])
  add("6A_clean", keys[i], ev[i, "clean"])
  add("6A_front", keys[i], as.numeric(front[i]))
}

remedy_crash <- function(a, use) {
  oc <- outcomes(a)
  tot <- 0
  for (j in seq_len(nrow(oc$ks))) {
    ks <- oc$ks[j, ]
    p <- oc$p[j]
    df <- demo_flags(ks, THR)
    i1 <- as.numeric(df$m >= 1)
    if (is_crash(df$D + i1, df$m) || use == "none") {
      tot <- tot + p * is_crash(df$D + i1, df$m)
      next
    }
    if (use == "I2") {
      fails <- a - ks
      rg <- expand.grid(lapply(fails, function(f) 0:f))
      for (r in seq_len(nrow(rg))) {
        js <- as.numeric(rg[r, ])
        q <- prod(dbinom(js, fails, P_OK))
        d2 <- demo_flags(ks + js, THR)
        tot <- tot + p * q * is_crash(d2$D + as.numeric(d2$m >= 1), d2$m)
      }
    } else {
      d3 <- demo_flags(ks, THR_LOW)
      adj <- if (d3$m > df$m) 1 else -1
      tot <- tot + p * is_crash(d3$D + as.numeric(d3$m >= 1) + adj, d3$m)
    }
  }
  tot
}
v2_table <- list(c(3,1,1,0,0,0), c(0,1,1,3,0,0), c(0,2,2,0,0,0), c(0,3,2,0,0,0), c(0,1,1,0,0,0),
                 c(4,1,0,0,0,0), c(3,2,0,0,0,0), c(3,0,2,0,0,0), c(3,1,0,0,1,0), c(0,2,2,0,1,0),
                 c(0,1,1,0,1,0), c(0,2,0,3,0,0), c(0,1,1,0,0,3), c(2,2,1,0,0,0), c(5,0,0,0,0,0),
                 c(3,0,0,2,0,0))
for (a in v2_table) {
  for (u in c("none", "I2", "I3")) add("6A_remedy", paste0(paste(a, collapse = ""), "_", u), remedy_crash(a, u))
}

# ---- 6A／6B 參考局（輸入：固定串流 u） ------------------------------------------
u_imp <- function(g, n, retry = 0) inp("rng_6A", paste0(if (retry) "r_" else "u_", g, n))
REF <- c(K = 3, D = 1, P = 1, V = 0, R = 0, W = 0)
ref_k <- sapply(PLAN, function(g) sum(vapply(seq_len(REF[[g]]), function(n) u_imp(g, n) >= 0.10, logical(1))))
ref_k[REF == 0] <- 0
stopifnot(all(ref_k == c(3, 1, 0, 0, 0, 0)))
d_ref <- demo_flags(ref_k, THR)
i1_ref <- as.numeric(d_ref$m >= 1)
add("6B_ref", "D", d_ref$D + i1_ref)
add("6B_ref", "m", d_ref$m)
add("6B_ref", "D_base", d_ref$D)
SCAN <- c("O", "K", "D", "P", "V", "S", "R")
for (g in SCAN) {
  s <- if (g %in% c("O", "S")) SC[1, g] else score_k(g, ref_k[g])
  add("6B_scan", g, s)
}
# 過度補救：參考局已崩盤仍按 I2 → 失敗的那一筆用重抽值
over_k <- ref_k
for (g in PLAN) for (n in seq_len(REF[g])) if (u_imp(g, n) < 0.10 && u_imp(g, n, 1) >= 0.10) over_k[g] <- over_k[g] + 1
d_over <- demo_flags(over_k, THR)
add("6B_over", "D", d_over$D + as.numeric(d_over$m >= 1))
add("6B_over", "m", d_over$m)
add("6B_over", "u_retry_P1", u_imp("P", 1, 1))

# ---- 6C 清除競速 --------------------------------------------------------------
audit_order <- function(fl) {
  rest <- setdiff(fl, "R")
  b <- sapply(rest, bits_of)
  c(if ("R" %in% fl) "R", rest[order(-b)])
}
d0_of <- function(m, rout, roche, i2) {
  d0 <- if (roche) 20 else 180 - 30 * m + (if (rout) 60 else 0)
  if (i2) d0 <- d0 - 30
  max(0, d0)
}
records_of <- function(fl, ks) {
  out <- character(0)
  for (g in setdiff(audit_order(fl), "V")) if (ks[g] > 0) out <- c(out, paste0(g, seq_len(ks[g])))
  out
}
default_queue <- function(fl, ks) {
  gs <- setdiff(fl, "V")
  cur <- sapply(gs, function(g) score_k(g, ks[g]))
  b <- sapply(gs, bits_of)
  gs <- gs[order(-cur, -b)]
  out <- character(0)
  for (g in gs) out <- c(out, paste0(g, seq_len(ks[g])))
  out
}
race <- function(queue, ord, d0, X, S, A, stalls) {
  done <- numeric(0)
  t <- 10
  for (i in seq_along(queue)) {
    t <- t + X[i] + (if (i == 2) 30 else 0)
    done[queue[i]] <- t
  }
  stalls <- sort(stalls)
  valid <- stalls[!(stalls >= 100 & stalls <= 140)]
  valid <- valid[seq_len(min(2, length(valid)))]
  used <- rep(FALSE, length(valid))
  nxt <- d0
  opens <- numeric(0)
  disc <- FALSE
  for (j in seq_along(ord)) {
    g <- ord[j]
    repeat {
      hit <- which(!used & valid <= nxt)
      if (!length(hit)) break
      si <- hit[1]
      used[si] <- TRUE
      nxt <- nxt + S[si]
    }
    opens[g] <- nxt
    recs <- queue[substr(queue, 1, 1) == g]
    if (g != "V" && any(done[recs] > nxt)) disc <- TRUE
    nxt <- nxt + A[j]
  }
  list(done = done, opens = opens, disc = disc)
}
X  <- sapply(1:5, function(i) inp("rng_6C", paste0("X", i)))
S  <- sapply(1:2, function(i) inp("rng_6C", paste0("S", i)))
A  <- sapply(1:6, function(i) inp("rng_6C", paste0("A", i)))   # 克羅爾被標：平均 120 秒，不必縮放
fl <- d_ref$fl
ord <- audit_order(fl)
rout_ref <- is_crash(d_ref$D + i1_ref, d_ref$m) && (d_ref$D + i1_ref) >= 8
d0 <- d0_of(d_ref$m, rout_ref, "R" %in% fl, FALSE)
q_her <- records_of(fl, ref_k)
q_score <- default_queue(fl, ref_k)
rc2 <- race(q_her, ord, d0, X, S, A, c(30, 150))
rc1 <- race(q_her, ord, d0, X, S, A, c(30))
rcs <- race(q_score, ord, d0, X, S, A, c(30, 150))
add("6C_ref", "d0", d0)
for (rec in names(rc2$done)) add("6C_ref", paste0("done_", rec), rc2$done[[rec]])
for (g in names(rc2$opens)) add("6C_ref", paste0("open_", g), rc2$opens[[g]])
add("6C_ref", "discovered", rc2$disc)
add("6C_one", "open_K", rc1$opens[["K"]])
add("6C_one", "discovered", rc1$disc)
add("6C_score", "done_K3", rcs$done[["K3"]])
add("6C_score", "discovered", rcs$disc)
add("6C_d0", "ref", d0)
add("6C_d0", "D2P2", d0_of(2, FALSE, FALSE, FALSE))
add("6C_d0", "K3D1P1_all", d0_of(3, TRUE, FALSE, FALSE))
add("6C_d0", "K3D1P1_all_I2", d0_of(3, TRUE, FALSE, TRUE))
add("6C_d0", "roche", d0_of(3, TRUE, TRUE, FALSE))
var_T <- 3 * 16 * 3.75^2
var_O <- 2 * 20^2 / 12
add("6C_norm", "var_T", var_T)
add("6C_norm", "var_O", var_O)
add("6C_norm", "p_safe_k", pnorm((250 - 220) / sqrt(var_T + var_O)))

# ---- 6D 主硬碟 ----------------------------------------------------------------
drives <- list(
  B = list(raw = c(1.8, 7.4, 9.9, 16.2, 22.7, 28.1), cache = c(4.0, 18.8),
           call = c(2.6, 5.9, 6.4, 11.8, 13.0, 15.4, 20.7, 21.5, 25.9, 27.7)),
  C = list(raw = c(2.4, 6.9, 11.3, 15.8, 21.0, 26.2), cache = c(4.5, 13.6, 19.1),
           call = c(1.1, 4.6, 9.1, 13.6, 17.9, 23.3, 28.3)),
  E = list(raw = c(3.1, 8.0, 12.2, 17.5, 24.4), cache = c(6.0, 10.3, 20.9, 27.0),
           call = c(5.1, 8.0, 10.1, 12.2, 14.3, 19.4, 23.0, 26.5, 29.0)),
  F = list(raw = c(0.9, 5.5, 12.8, 14.0, 19.6, 25.3), cache = c(8.2, 23.1),
           call = c(3.9, 10.6, 17.2, 22.0, 28.8))
)
units <- function(x) round(x * 20)
match_count <- function(calls, qs, tau_u) {
  cu <- sort(units(calls))
  used <- rep(FALSE, length(cu))
  m <- 0
  for (q in sort(units(qs))) {
    target <- q + tau_u
    idx <- which(!used & abs(cu - target) <= 6)
    if (length(idx)) {
      used[idx[1]] <- TRUE
      m <- m + 1
    }
  }
  m
}
for (dv in names(drives)) {
  d <- drives[[dv]]
  for (kind in c("raw", "all")) {
    qs <- if (kind == "raw") d$raw else sort(c(d$raw, d$cache))
    curve <- sapply(0:80, function(i) match_count(d$call, qs, i))
    best <- max(curve)
    taus <- (0:80)[curve == best] / 20
    add("6D", paste0(dv, "_", kind, "_M"), best)
    add("6D", paste0(dv, "_", kind, "_ochiai"), best / sqrt(length(d$call) * length(qs)))
    add("6D", paste0(dv, "_", kind, "_tau_lo"), min(taus))
    add("6D", paste0(dv, "_", kind, "_tau_hi"), max(taus))
    for (i in 0:80) add("6D_curve", sprintf("%s_%s_%03d", dv, kind, i * 5), curve[i + 1])
  }
}
add("6D", "C_raw_at_220", match_count(drives$C$call, drives$C$raw, 44))
add("6D", "E_all_at_200", match_count(drives$E$call, sort(c(drives$E$raw, drives$E$cache)), 40))

# ---- 6E 另一把椅子 --------------------------------------------------------------
attr <- list(
  "1" = list("1A" = c(1, 1, 1), "1B" = c(1, 0, 0), "1C" = c(0, 0, 0)),
  "2" = list("2A" = c(1, 1, 1), "2B" = c(0, 1, 0), "2C" = c(0, 0, 0)),
  "3" = list("3A" = c(0, 0, 0), "3B" = c(1, 1, 1), "3C" = c(1, 1, 0))
)
zone_r1 <- c("1A" = "B", "1B" = "D", "1C" = "B")
habit_rows <- list(
  ref    = rbind(c(5, 6), c(4, 5), c(3, 4)),
  inland = rbind(c(1, 6), c(4, 5), c(3, 4)),
  public = rbind(c(5, 6), c(1, 5), c(3, 4)),
  upward = rbind(c(5, 6), c(4, 5), c(0, 4)),
  noise  = rbind(c(3, 6), c(2, 5), c(2, 4)),
  anti   = rbind(c(0, 6), c(0, 5), c(0, 4))
)
theta_of <- function(h) (h[, 1] + 1) / (h[, 2] + 2)
hscore <- function(th, a) prod(ifelse(a == 1, th, 1 - th))
round_rank <- function(th, rnd) {
  op <- names(attr[[rnd]])
  s <- sapply(op, function(o) hscore(th, attr[[rnd]][[o]]))
  water <- sapply(op, function(o) attr[[rnd]][[o]][1])
  ordr <- order(-round(s, 12), -water, op)
  list(opt = op[ordr], s = s[ordr])
}
for (nm in names(habit_rows)) {
  th <- theta_of(habit_rows[[nm]])
  for (i in 1:3) add("6E_theta", paste0(nm, "_", i), th[i])
  for (rnd in c("1", "2", "3")) {
    rr <- round_rank(th, rnd)
    for (pos in 1:3) add("6E_rank", sprintf("%s_r%s_%d_%s", nm, rnd, pos, rr$opt[pos]), rr$s[pos])
  }
}
th_ref <- theta_of(habit_rows$ref)
top1 <- round_rank(th_ref, "1")$opt[1]
prior_r1 <- sapply(names(zone_r1), function(o) 0.3 / 3 + (if (o == top1) 0.7 else 0))
lik_B <- as.numeric(zone_r1 == "B")
post_r1 <- prior_r1 * lik_B / sum(prior_r1 * lik_B)
for (o in names(zone_r1)) {
  add("6E_post", o, post_r1[[o]])
  add("6E_intercept1", o, post_r1[[o]] * 0.8)
  add("6E_prior", o, prior_r1[[o]])
}
minimax <- function(r) {
  a <- 0.8 - r
  p <- (1 / a) / sum(1 / a)
  v <- 1 / sum(1 / a) + sum(p * r)
  list(a = a, p = p, v = v, q = (v - r) / a)
}
r_win <- c(0.10, 0.05, 0.15)
r_win4 <- c(0.05, 0.05, 0.15)
mm <- minimax(r_win)
mm4 <- minimax(r_win4)
for (tag in c("noR4", "R4")) {
  z <- if (tag == "noR4") mm else mm4
  for (i in 1:3) add("6E_minimax", paste0(tag, "_p", i), z$p[i])
  for (i in 1:3) add("6E_minimax", paste0(tag, "_q", i), z$q[i])
  add("6E_minimax", paste0(tag, "_v"), z$v)
}
die_fail <- function(w, r) {
  p <- w / sum(w)
  p * (0.8 - r) + sum(p * r)
}
die_guarantee <- function(w, r) max(die_fail(w, r))
best_die <- function(r) {
  best_w <- NULL; best_g <- Inf
  for (a in 0:20) for (b in 0:(20 - a)) {
    w <- c(a, b, 20 - a - b)
    g <- die_guarantee(w, r)
    if (g < best_g - 1e-15) { best_g <- g; best_w <- w }
  }
  list(w = best_w, g = best_g)
}
bd <- best_die(r_win)
bd4 <- best_die(r_win4)
add("6E_die", "best_noR4_w", sum(bd$w * c(10000, 100, 1)))
add("6E_die", "best_noR4_g", bd$g)
add("6E_die", "best_R4_w", sum(bd4$w * c(10000, 100, 1)))
add("6E_die", "best_R4_g", bd4$g)
for (w in list(c(7, 6, 7), c(6, 6, 6), c(6, 6, 7), c(7, 7, 6), c(20, 0, 0), c(0, 20, 0), c(0, 0, 20))) {
  tag <- paste(sprintf("%02d", w), collapse = "")
  f <- die_fail(w, r_win)
  add("6E_die", paste0("g_", tag), max(f))
  add("6E_die", paste0("q_", tag), sum(mm$q * f))
  for (i in 1:3) add("6E_die", sprintf("f_%s_%s", tag, c("A", "B", "C")[i]), f[i])
}
add("6E_die", "g_r0_777", die_guarantee(c(7, 7, 6), c(0, 0, 0)))
add("6E_die", "g_r0_666", die_guarantee(c(6, 6, 6), c(0, 0, 0)))
add("6E_die", "v_r0", minimax(c(0, 0, 0))$v)

# 參考局三回合（輸入：固定串流）
u1 <- inp("rng_6E", "u1"); u2 <- inp("rng_6E", "u2"); die <- inp("rng_6E", "die")
u3 <- inp("rng_6E", "u3"); v3 <- inp("rng_6E", "v3")
r1_rank <- round_rank(th_ref, "1")$opt
r2_rank <- round_rank(th_ref, "2")$opt
block2 <- r2_rank[match("1B", r1_rank)]
contact2 <- block2 == "2B" && u2 < 0.8
block3 <- if (v3 < mm$q[1]) "3A" else if (v3 < mm$q[1] + mm$q[2]) "3B" else "3C"
w_ref <- c(7, 6, 7)
exit3 <- if (die <= w_ref[1]) "3A" else if (die <= w_ref[1] + w_ref[2]) "3B" else "3C"
stopifnot(block2 == "2B", block3 == "3C", exit3 == "3A", u3 >= r_win[1])
f_ref <- die_fail(w_ref, r_win)
add("6E_ref", "contact2", contact2)
add("6E_ref", "p_fail_vs_block", f_ref[match(block3, c("3A", "3B", "3C"))])
add("6E_ref", "p_fail_vs_q", sum(mm$q * f_ref))
add("6E_ref", "guarantee", max(f_ref))

# ---- 交叉比對 -----------------------------------------------------------------
rdf <- do.call(rbind, lapply(rows[seq_len(n_rows)], as.data.frame))
write.csv(rdf, r_csv, row.names = FALSE)
cmp_py <- py[!grepl("^rng_", py$section), ]
m <- merge(cmp_py, rdf, by = c("section", "key"), all = TRUE)
missing <- m[is.na(m$py_value) | is.na(m$r_value), ]
if (nrow(missing)) {
  print(head(missing, 20))
  stop(sprintf("%d rows missing on one side", nrow(missing)))
}
m$abs_diff <- abs(m$py_value - m$r_value)
m$pass <- m$abs_diff < TOL
m <- m[order(m$section, m$key), ]
write.csv(m, cross_csv, row.names = FALSE)
max_diff <- max(m$abs_diff)
cat(sprintf("SP6 rows compared: %d | max_abs_diff: %.3e\n", nrow(m), max_diff))
if (!all(m$pass)) {
  print(head(m[!m$pass, ], 20))
  stop("SP6 cross-check FAILED")
}
cat("ALL SP6 CHECKS PASSED (max_abs_diff < 1e-12)\n")
