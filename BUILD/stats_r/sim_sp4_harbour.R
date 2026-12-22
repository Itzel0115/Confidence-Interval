# 第四章港區追逐：能解析算的用積分，其餘用 Base R 自己抽亂數模擬。
# 規則照 sp4_model.py 的 harbor_run() 重寫成整批運算，不呼叫也不讀取 Python 的模擬結果，
# 只在最後拿 sim_py_reference.csv 的平均和標準差比對。
#
# 用法（專案根目錄）：
#   Rscript --vanilla BUILD/stats_r/sim_sp4_harbour.R                  解析值、四組模擬、五個種子
#   Rscript --vanilla BUILD/stats_r/sim_sp4_harbour.R --draws 檔案     讀入 Python 端逐局抽到的值，輸出逐局結果
#
# 四組模擬：
#   d3_cross / d3_detour        走預設路線到鹽倉街口（22:25:48）後才開始抽亂數，過橋或繞路
#   start_uphill / start_canal  從九號碼頭開始全部抽亂數，過橋，最後走上坡巷或運河堤
# 時間單位是分鐘，從 22:00 起算。末班纜車 22:41 開。
RAIN_M <- 1.30; RAIN_S <- 1.50
road <- data.frame(row.names = c("e1a", "e2a", "e3", "e4", "e3d", "eXT", "e5a", "e5c", "e6a", "e7a", "e7b"),
  med = c(3.0, 4.0, 3.0, 1.5, 4.5, 1.5, 1.6, 2.0, 1.5, 1.4, 1.7),
  sd  = c(.12, .12, .10, .08, .12, .10, .15, .15, .12, .15, .12),
  rho = c(.85, .85, .85, .85, .85, .85, 1.30, 1.30, .85, .85, .85))
FIX <- list(e1a = 4.20, e2a = 6.10, u_hide = 0.62)  # 到鹽倉街口之前已經發生的事

harbour <- function(n, d3 = "cross", d6 = "uphill", from_street = FALSE, draws = NULL) {
  get <- function(k, make) {
    if (!is.null(draws)) return(draws[[k]])
    if (from_street && k %in% names(FIX)) return(rep(FIX[[k]], n))
    make()
  }
  z <- function(k) get(k, function() rnorm(n))
  u <- function(k) get(k, function() runif(n))
  drive <- function(k) get(k, function() rlnorm(n, log(road[k, "med"] * RAIN_M), road[k, "sd"] * RAIN_S))

  t <- rep(13, n)          # 目前時刻
  g <- rep(2.5, n)         # 黑車落後幾分鐘
  a <- rep(NA_real_, n)    # 另一台車落後幾分鐘，NA 表示還沒跟上
  lost <- rep(FALSE, n)    # 黑車已經被甩掉
  dmg <- integer(n)
  hurt <- function(i) { i[is.na(i)] <- FALSE; dmg <<- pmin(3L, dmg + i); i }
  shift <- function(k, time) {
    d <- (road[k, "rho"] - 1) * time
    t <<- t + time; g <<- ifelse(lost, g, g + d); a <<- a + d
  }
  bump <- function() {
    b <- hurt(!lost & g < 0.25); c <- hurt(a < 0.25)
    g[b] <<- 1.5; a[c] <<- 1.5; t <<- t + 0.5 * (b | c)
  }
  caught <- function(i) { i <- hurt(i); t <<- t + 1.5 * i; a[i] <<- 0.5 }
  shake <- function() lost <<- lost | g >= 5

  shift("e1a", drive("e1a")); bump()
  hid <- u("u_hide") < ifelse(g > 1, 0.8, 0.55)                    # 貨櫃場躲車
  hurt(!hid); t <- t + ifelse(hid, 2.5, 1); g <- ifelse(hid, pmax(g, 3.5), 1.5)
  shift("e2a", drive("e2a")); bump()

  at_plaza <- u("A_state") < 0.4                                   # 另一台車已在電車廣場
  reach <- t + 6 * RAIN_M * exp(0.25 * z("z_A_plaza"))             # 還在北邊的話幾點到廣場
  g <- g + ifelse(!lost & g > 1.5 & u("u_guess") >= 0.7, 2, 0)
  state <- rep("none", n)
  if (d3 == "cross") {
    shift("e3", drive("e3")); gate <- t
    up <- 30 + pmax(1, get("D", function() rnorm(n, 6, 2)))        # 橋 22:30 打開，up 是放下來的時刻
    state[gate >= 29.75 & gate < 30] <- "scrape"
    state[gate >= 30 & gate < up] <- "open"
    hurt(state == "scrape")
    held <- !lost & gate + g >= 30 & gate + g < up                 # 黑車被橋擋住
    g <- ifelse(held, up - gate, g)
    inland <- state == "open"
    lost <- lost | (!inland & g >= 5)
    k <- ifelse(inland, drive("eXT"), drive("e4"))                 # 兩段的 rho 相同
    shift("e4", k)
  } else {
    inland <- rep(TRUE, n)
    shift("e3d", drive("e3d"))
  }
  shake()
  caught(inland & ifelse(at_plaza, u("u_plaza") < 0.85, reach <= t)); bump()

  t5 <- ifelse(inland, drive("e5c"), drive("e5a"))                 # 兩段的 rho 相同
  shift("e5a", t5)
  hurt(!inland & u("u_mirror") < 0.3)
  shake(); bump()
  shift("e6a", drive("e6a")); bump()

  if (d6 == "canal") {
    shift("e7a", drive("e7a"))
    skid <- hurt(u("u_skid") < 0.25); t <- t + 0.5 * skid
    walk <- 0.4; ramp <- 0.8
  } else {
    t7 <- drive("e7b"); shift("e7b", t7)
    caught(is.na(a) & 1.7 * RAIN_M * exp(0.35 * z("z_A_d6")) <= 0.5 * t7)
    walk <- 0.5; ramp <- 0
  }
  bump()
  board <- t + walk
  a_plat <- ifelse(is.na(a), 35.5 + 5 * RAIN_M * exp(0.12 * z("z_A_plat")), t + pmax(a, 0.3) + 0.4) + ramp
  b_plat <- ifelse(lost, 35 + 7 * exp(0.2 * z("z_B_lost")), t + pmax(g, 0.3) + 0.4) + ramp
  data.frame(on_time = board <= 41, clean = board <= 41 & pmin(a_plat, b_plat) >= 41,
             bridge_open = state == "open", B_lost = lost, mean_damage = dmg)
}

args <- commandArgs(TRUE)
if (length(args) == 2 && args[1] == "--draws") {
  z <- read.csv(args[2])
  out <- lapply(split(z, z$run), function(d) {
    p <- strsplit(d$run[1], "_")[[1]]
    r <- harbour(nrow(d), d3 = p[1], d6 = p[2], draws = d)
    cat(sprintf("%-15s n=%d mismatches: %s\n", d$run[1], nrow(d),
                paste(names(r), sapply(names(r), function(k) sum(is.na(r[[k]]) | r[[k]] != d[[paste0("py_", k)]])), collapse = ", ")))
  })
  quit(status = 0)
}

cat("exact values (plnorm / integrate)\n")
late <- function(m, s) plnorm(4.2, log(3 * m), 0.10 * s, lower.tail = FALSE)
cat(sprintf("  P(T > 4.2)  dry %.6f  rain %.6f\n", late(1, 1), late(RAIN_M, RAIN_S)))
for (m in c(1.1, 1.2, 1.3, 1.4)) cat(sprintf("  rain multiplier %.1f: %.4f\n", m, late(m, RAIN_S)))
dens <- function(x) dlnorm(x, log(3.9), 0.15)
stay <- function(x) ifelse(x < 5.2, 1, pnorm(x - 4.2, 6, 2, lower.tail = FALSE))  # 到橋頭時橋還沒放下
p_open <- integrate(dens, 4.2, 5.2, rel.tol = 1e-10)$value + integrate(function(x) dens(x) * stay(x), 5.2, 30, rel.tol = 1e-10)$value
cat(sprintf("  P(bridge open on arrival) %.6f,  P(gate 22:29:45-22:30:00) %.6f\n", p_open, diff(plnorm(c(3.95, 4.2), log(3.9), 0.15))))

here <- dirname(normalizePath(sub("^--file=", "", grep("^--file=", commandArgs(FALSE), value = TRUE)[1])))
py <- read.csv(file.path(here, "sim_py_reference.csv")); py <- py[py$chapter == "sp4", ]
runs <- list(d3_cross = list(20000L, "cross", "uphill", TRUE), d3_detour = list(20000L, "detour", "uphill", TRUE),
             start_uphill = list(200000L, "cross", "uphill", FALSE), start_canal = list(200000L, "cross", "canal", FALSE))
one <- function(name, seed) {
  set.seed(seed, kind = "Mersenne-Twister", normal.kind = "Inversion", sample.kind = "Rejection")
  r <- runs[[name]]; harbour(r[[1]], r[[2]], r[[3]], r[[4]])
}
ok <- TRUE; seed <- 27182818
cat(sprintf("\nsimulation, main seed %d\n%-13s %-12s %7s %9s %8s %9s %7s\n", seed, "run", "metric", "n", "R", "mcse", "Python", "z"))
res <- lapply(seq_along(runs), function(i) one(names(runs)[i], seed + i)); names(res) <- names(runs)
for (nm in names(res)) for (k in names(res[[nm]])) {
  x <- as.numeric(res[[nm]][[k]]); n <- length(x); r <- py[py$strategy == nm & py$metric == k, ]
  se <- sd(x) / sqrt(n); z <- if (se == 0 && r$sd == 0) 0 else (mean(x) - r$mean) / sqrt(se^2 + r$sd^2 / r$n)
  ok <- ok && abs(z) < 4
  cat(sprintf("%-13s %-12s %7d %9.5f %8.5f %9.5f %7.2f\n", nm, k, n, mean(x), se, r$mean, z))
}
gap <- function(p, q, n) { d <- p - q; se <- sqrt((p * (1 - p) + q * (1 - q)) / n); c(d, d - 1.96 * se, d + 1.96 * se) }
pc <- function(nm) py$mean[py$strategy == nm & py$metric == "clean"]
f <- function(v) sprintf("%.1f pp, 95%% CI [%.1f, %.1f]", 100 * v[1], 100 * v[2], 100 * v[3])
cat("\nclean escape, cross minus detour\n  R     ", f(gap(mean(res$d3_cross$clean), mean(res$d3_detour$clean), 20000)),
    "\n  Python", f(gap(pc("d3_cross"), pc("d3_detour"), 20000)), "\n")

cat("\nfive more seeds, 20,000 runs each\nseed    open  on_time  clean | detour on_time  clean\n")
for (s in c(101, 202, 303, 404, 505)) {
  a <- one("d3_cross", s); b <- one("d3_detour", s + 5000)
  cat(sprintf("%4d  %.4f   %.4f %.4f |         %.4f %.4f\n", s, mean(a$bridge_open), mean(a$on_time), mean(a$clean), mean(b$on_time), mean(b$clean)))
}
set.seed(161803); a <- harbour(1000000L, "cross", "uphill", TRUE); b <- harbour(1000000L, "detour", "uphill", TRUE)
cat(sprintf("1,000,000 runs: open %.4f on_time %.4f clean %.4f | detour on_time %.4f clean %.4f (mcse < 0.0005)\n",
            mean(a$bridge_open), mean(a$on_time), mean(a$clean), mean(b$on_time), mean(b$clean)))
ok <- ok && abs(mean(a$bridge_open) - p_open) < 4 * sqrt(p_open * (1 - p_open) / 1e6)
if (!ok) stop("SP4 SIMULATION OUTSIDE TOLERANCE (|z| >= 4)")
cat("SP4 SIMULATION CONSISTENT (all |z| < 4)\n")
