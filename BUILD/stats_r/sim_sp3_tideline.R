# 第三章「潮線」賭局模擬：Base R 自己洗牌、自己選邊、自己結算。
# 亂數種子與 Python 不同，因此比的是平均、標準差與模擬誤差，不比逐盒結果。
#
# 用法（專案根目錄）：
#   Rscript --vanilla BUILD/stats_r/sim_sp3_tideline.R              主種子加五個種子，各一萬盒
#   Rscript --vanilla BUILD/stats_r/sim_sp3_tideline.R --deck 檔案  讀入固定牌序（36 欄牌、24 欄選邊），輸出每盒總額
#
# 規則（同 sp3_model.py 與遊戲的 core.ts）：
#   點數 1 到 9 各四張，不放回。潮線是 1 或 9 時不下注，直接翻下一張。
#   押漲或押退，押中付「比潮線小的張數：比潮線大的張數」（以新牌計，捨去到十元）。平潮扣半注。
#   押平潮，押中付十倍，沒中全輸。每盒 24 手，每手固定 100 元，不因籌碼多寡提早結束。
# 策略：
#   tide   只看潮線。小於 5 押漲，大於 5 押退，等於 5 丟硬幣。
#   count  連剩牌一起算。三種押法算凱利比例，押最大的；都不大於 0 時，押漲退之中期望淨利較高的一邊。
#   updown 同 count，但不准押平潮（敏感度分析用）。
HANDS <- 24L
STAKE <- 100

win_pay <- function(up, t) floor(ifelse(up, (t - 1) / (9 - t), (9 - t) / (t - 1)) * STAKE / 10 + 1e-9) * 10

# 凱利比例：對數成長率的一階導數遞減，用二分法找零點。Python 端用二次方程封閉解。
kelly_root <- function(pw, pt, pl, m) {
  ev <- pw * m - pl - pt / 2
  f <- numeric(length(pw))
  go <- ev > 1e-12
  sure <- go & pt == 0 & pl == 0
  f[sure] <- 1
  go <- which(go & !sure)
  if (length(go)) {
    pw <- pw[go]; pt <- pt[go]; pl <- pl[go]; m <- m[go]
    lo <- numeric(length(go)); hi <- rep(1, length(go))
    for (k in 1:50) {
      x <- (lo + hi) / 2
      up <- pw * m / (1 + x * m) - (pt / 2) / (1 - x / 2) - pl / (1 - x) > 0
      lo <- ifelse(up, x, lo); hi <- ifelse(up, hi, x)
    }
    f[go] <- (lo + hi) / 2
  }
  f
}

# 回傳 1 押漲、2 押退、3 押平潮
choose_count <- function(t, counts, allow_tie) {
  n <- rowSums(counts)
  at <- cbind(seq_along(t), t)
  below <- t(apply(counts, 1, cumsum))[at] - counts[at]
  p_tie <- counts[at] / n; p_dn <- below / n; p_up <- (n - below - counts[at]) / n
  mu <- (t - 1) / (9 - t); md <- 1 / mu
  ev_up <- p_up * mu - p_dn - p_tie / 2
  ev_dn <- p_dn * md - p_up - p_tie / 2
  f_up <- kelly_root(p_up, p_tie, p_dn, mu)
  f_dn <- kelly_root(p_dn, p_tie, p_up, md)
  f_ti <- if (allow_tie) pmax(0, (11 * p_tie - 1) / 10) else rep(0, length(t))
  best <- pmax(f_up, f_dn, f_ti)
  ifelse(best <= 1e-12, ifelse(ev_up > ev_dn + 1e-12, 1, 2),
         ifelse(f_up >= best - 1e-10, 1, ifelse(f_dn >= best - 1e-10, 2, 3)))
}

# cards：盒 × 36 的牌序。coins：盒 × 24，1 押漲、2 押退。回傳每盒每手淨利與押法。
play <- function(cards, coins, strategy) {
  B <- nrow(cards)
  counts <- matrix(4L, B, 9)
  tide <- cards[, 1]
  counts[cbind(1:B, tide)] <- counts[cbind(1:B, tide)] - 1L
  hand <- integer(B); net <- matrix(NA_real_, B, HANDS); kind <- matrix(NA_real_, B, HANDS)
  for (i in 2:36) {
    x <- cards[, i]
    live <- which(tide != 1 & tide != 9 & hand < HANDS)
    if (length(live)) {
      t <- tide[live]; h <- hand[live] + 1L
      k <- if (strategy == "tide") ifelse(t < 5, 1, ifelse(t > 5, 2, coins[cbind(live, h)]))
           else choose_count(t, counts[live, , drop = FALSE], strategy == "count")
      y <- x[live]
      hit <- ifelse(k == 1, y > t, ifelse(k == 2, y < t, y == t))
      net[cbind(live, h)] <- ifelse(k == 3, ifelse(hit, 10 * STAKE, -STAKE),
                             ifelse(y == t, -STAKE / 2, ifelse(hit, win_pay(k == 1, t), -STAKE)))
      kind[cbind(live, h)] <- k
      hand[live] <- h
    }
    counts[cbind(1:B, x)] <- counts[cbind(1:B, x)] - 1L
    tide <- x
  }
  stopifnot(all(hand == HANDS), !anyNA(net), all(counts == 0L))
  list(net = net, kind = kind)
}

shuffle <- function(B, seed) {
  set.seed(seed, kind = "Mersenne-Twister", normal.kind = "Inversion", sample.kind = "Rejection")
  cards <- t(replicate(B, sample(rep(1:9, each = 4))))
  list(cards = cards, coins = matrix(sample(1:2, B * HANDS, TRUE), B))
}

args <- commandArgs(TRUE)
if (length(args) == 2 && args[1] == "--deck") {
  z <- as.matrix(read.csv(args[2], header = FALSE))
  s <- c("tide", "count")
  tot <- sapply(s, function(k) rowSums(play(z[, 1:36], z[, 37:60] + 1, k)$net))
  write.csv(tot, stdout(), row.names = FALSE)
  quit(status = 0)
}

# 只看潮線的理論值（精確）。
# 24 手平均：第 h 張非 1 非 9 的牌是潮線，它後面那張是 1 或 9 的機率對每個 h 都是 8/36，
# 否則均勻落在其餘 27 張 2 到 8 的牌。因此每一手期望值相同。
# 第一手另算：已知第一張就是潮線，剩 35 張，1 或 9 的機率是 8/35。
edge <- function(t, up, p19) {
  live <- (1 - p19) / 27; end <- p19 / 8
  w <- if (up) 4 * (8 - t) * live + 4 * end else 4 * (t - 2) * live + 4 * end
  tie <- 3 * live
  w * win_pay(up, t) - (1 - w - tie) * STAKE - tie * STAKE / 2
}
tide_ev <- function(p19) mean(c(sapply(2:4, edge, TRUE, p19), (edge(5, TRUE, p19) + edge(5, FALSE, p19)) / 2, sapply(6:8, edge, FALSE, p19)))
theory <- tide_ev(8 / 36)

here <- dirname(normalizePath(sub("^--file=", "", grep("^--file=", commandArgs(FALSE), value = TRUE)[1])))
py <- read.csv(file.path(here, "sim_py_reference.csv")); py <- py[py$chapter == "sp3", ]
B <- 10000L
seeds <- c(31415926, 101, 202, 303, 404, 505)  # 第一個是主種子
ok <- TRUE
cat(sprintf("%d boxes, %d hands, stake %d, exact mean for tide %.4f (first hand only %.4f)\n", B, HANDS, STAKE, theory, tide_ev(8 / 35)))
cat(sprintf("%-9s %-7s %9s %8s %7s %20s %7s\n", "seed", "policy", "mean", "sd", "mcse", "95% CI", "z vs py"))
pooled <- list()
by_hand <- NULL
for (sd0 in seeds) {
  d <- shuffle(B, sd0)
  a <- play(d$cards, d$coins, "tide"); b <- play(d$cards, d$coins, "count"); u <- play(d$cards, d$coins, "updown")
  y <- list(tide = rowMeans(a$net), count = rowMeans(b$net), updown = rowMeans(u$net))
  y$diff <- y$count - y$tide
  for (k in c("tide", "count", "diff", "updown")) {
    m <- mean(y[[k]]); s <- sd(y[[k]]); se <- s / sqrt(B); r <- py[py$strategy == k, ]
    z <- if (nrow(r)) (m - r$mean) / sqrt(se^2 + r$sd^2 / r$n) else NA
    if (!is.na(z)) ok <- ok && abs(z) < 4
    if (k == "tide") ok <- ok && abs(m - theory) / se < 4
    cat(sprintf("%-9d %-7s %9.3f %8.3f %7.3f %20s %7s\n", as.integer(sd0), k, m, s, se,
                sprintf("[%.2f, %.2f]", m - 1.96 * se, m + 1.96 * se), if (is.na(z)) "-" else sprintf("%.2f", z)))
    pooled[[k]] <- c(pooled[[k]], y[[k]])
  }
  by_hand <- rbind(by_hand, b$net)
  if (sd0 == seeds[1]) {
    mix <- tabulate(b$kind, 3) / length(b$kind)
    by_kind <- sapply(1:3, function(k) mean(b$net[b$kind == k]))
  }
}
cat("\nall six seeds pooled\n")
for (k in names(pooled)) {
  x <- pooled[[k]]; se <- sd(x) / sqrt(length(x))
  cat(sprintf("%-7s mean %8.3f  mcse %.3f  95%% CI [%.2f, %.2f]\n", k, mean(x), se, mean(x) - 1.96 * se, mean(x) + 1.96 * se))
}
cat(sprintf("\ncount policy, main seed: up %.1f%%, down %.1f%%, tie %.1f%% of hands; mean net per hand %.2f / %.2f / %.2f\n",
            100 * mix[1], 100 * mix[2], 100 * mix[3], by_kind[1], by_kind[2], by_kind[3]))
cat(sprintf("share of boxes with 24-hand total > 0, main seed: tide %.1f%%, count %.1f%%\n",
            100 * mean(pooled$tide[1:B] > 0), 100 * mean(pooled$count[1:B] > 0)))
cat("count policy, mean net by hand, all six seeds:\n")
hm <- colMeans(by_hand); hs <- apply(by_hand, 2, sd) / sqrt(nrow(by_hand))
print(round(data.frame(hand = 1:HANDS, mean = hm, mcse = hs, lo95 = hm - 1.96 * hs, hi95 = hm + 1.96 * hs), 2), row.names = FALSE)
if (!ok) stop("SP3 SIMULATION OUTSIDE TOLERANCE (|z| >= 4)")
cat("SP3 SIMULATION CONSISTENT (all |z| < 4)\n")
