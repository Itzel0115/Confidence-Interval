# =============================================================================
# verify_sp2.R — SP2《樣本與校準》／CH2《行李員》Base R 4.3.1 獨立重算與交叉比對
#
# 只用 Base R（不依賴任何外掛套件），獨立讀取 travel_weeks.csv 與 oscar_log.csv，
# 並與 BUILD/stats_py/sp2_py_check.csv 逐列比對（通過門檻：max_abs_diff < 1e-12）。
#
# 用法：Rscript BUILD/stats_r/verify_sp2.R
# =============================================================================

options(digits = 17, stringsAsFactors = FALSE)

get_script_dir <- function() {
  args <- commandArgs(trailingOnly = FALSE)
  f <- sub("^--file=", "", args[grep("^--file=", args)])
  if (length(f) == 1) return(dirname(normalizePath(f)))
  getwd()
}
script_dir <- get_script_dir()
build_dir  <- dirname(script_dir)
py_csv     <- file.path(build_dir, "stats_py", "sp2_py_check.csv")
r_csv      <- file.path(script_dir, "sp2_r_check.csv")
cross_csv  <- file.path(script_dir, "sp2_cross_check.csv")
weeks_csv  <- file.path(script_dir, "travel_weeks.csv")
log_csv    <- file.path(script_dir, "oscar_log.csv")
TOL        <- 1e-12

rows <- list()
add <- function(section, key, val) {
  rows[[length(rows) + 1]] <<- data.frame(section = section, key = key, r_value = as.numeric(val))
}

# ---- 1. 紅隼基率與敏感度分析（N = 3,500） -------------------------------------
N_WEEK <- 3500
scenarios <- list(
  list("baseline_7_02_93",      7, 0.93, 0.002),
  list("whatif_ours20",        20, 0.93, 0.002),
  list("whatif_fpr1pct",        7, 0.93, 0.01),
  list("whatif_ours20_fpr1pct",20, 0.93, 0.01),
  list("whatif_sens80",         7, 0.80, 0.002),
  list("whatif_fpr04pct",       7, 0.93, 0.004),
  list("whatif_fpr005pct",      7, 0.93, 0.0005),
  list("whatif_ours40",        40, 0.93, 0.002),
  list("whatif_ours1",          1, 0.93, 0.002),
  list("edge_ours0",            0, 0.93, 0.002),
  list("edge_fpr0",             7, 0.93, 0.0),
  list("trap_swapped",          7, 0.002, 0.93)
)

for (sc in scenarios) {
  nm <- sc[[1]]; ours <- sc[[2]]; sens <- sc[[3]]; fpr <- sc[[4]]
  tp <- ours * sens
  fp <- (N_WEEK - ours) * fpr
  tot <- tp + fp
  ppv <- if (tot > 0) tp / tot else 0
  add("grid", paste0(nm, ".tp"), tp)
  add("grid", paste0(nm, ".fp"), fp)
  add("grid", paste0(nm, ".list_len"), tot)
  add("grid", paste0(nm, ".ppv"), ppv)
  if (ours > 0 && tot > 0) {
    add("grid", paste0(nm, ".enrich"), ppv / (ours / N_WEEK))
  }
}

# ---- 2. 奧斯塔文 12 週入境與名單（獨立讀檔＋t.test / qt 雙驗） ------------------
tw <- read.csv(weeks_csv, fileEncoding = "UTF-8")
stopifnot(nrow(tw) == 12)

for (col in c("travelers", "list_size")) {
  x <- tw[[col]]
  tt <- t.test(x, conf.level = 0.95)
  m <- mean(x); s <- sd(x); se <- s / sqrt(length(x))
  tc <- qt(0.975, df = length(x) - 1)
  stopifnot(abs((m - tc * se) - tt$conf.int[1]) < 1e-12)
  stopifnot(abs((m + tc * se) - tt$conf.int[2]) < 1e-12)
  add("weeks", paste0(col, ".mean"), m)
  add("weeks", paste0(col, ".sd"), s)
  add("weeks", paste0(col, ".se"), se)
  add("weeks", paste0(col, ".t_crit"), tc)
  add("weeks", paste0(col, ".ci95_lo"), tt$conf.int[1])
  add("weeks", paste0(col, ".ci95_hi"), tt$conf.int[2])
  qs <- quantile(x, probs = c(0.05, 0.25, 0.50, 0.75, 0.95), names = FALSE)
  nms <- c("q05", "q25", "q50", "q75", "q95")
  for (i in seq_along(qs)) add("weeks", paste0(col, ".", nms[i]), qs[i])
}

# ---- 3. 提奧多藍色筆記本 40 筆＋核對頁 2x2 校準與 95% 信賴區間 ------------------
ol <- read.csv(log_csv, fileEncoding = "UTF-8")
stopifnot(nrow(ol) == 40)
hit_by_type <- tapply(ol$verified, ol$read_type, mean)
cnt_by_type <- tapply(ol$verified, ol$read_type, length)

calib <- list(
  list("lying",   "說謊", 15, 25, 3, 20),
  list("nervous", "緊張",  7, 28, 5, 30),
  list("gut",     "直覺",  5, 20, 5, 20)
)

z <- qnorm(0.975)
apply_lr <- function(p, lr) { o <- (p / (1 - p)) * lr; o / (1 + o) }

for (cb in calib) {
  k <- cb[[1]]; zh <- cb[[2]]; a <- cb[[3]]; n1 <- cb[[4]]; b <- cb[[5]]; n0 <- cb[[6]]
  stopifnot(cnt_by_type[[zh]] == a + b)
  hr <- hit_by_type[[zh]]
  ho <- hr / (1 - hr)
  po <- n1 / n0
  tpr <- a / n1
  fpr <- b / n0
  lr_pos <- tpr / fpr
  lr_neg <- ((n1 - a) / n1) / ((n0 - b) / n0)
  stopifnot(abs(ho - po * lr_pos) < 1e-12)
  se_log <- sqrt(1/a - 1/n1 + 1/b - 1/n0)
  ci_lo <- exp(log(lr_pos) - z * se_log)
  ci_hi <- exp(log(lr_pos) + z * se_log)

  add("calib", paste0(k, ".hit_rate"), hr)
  add("calib", paste0(k, ".hit_odds"), ho)
  add("calib", paste0(k, ".prior_odds"), po)
  add("calib", paste0(k, ".tpr"), tpr)
  add("calib", paste0(k, ".fpr"), fpr)
  add("calib", paste0(k, ".lr_pos"), lr_pos)
  add("calib", paste0(k, ".lr_neg"), lr_neg)
  add("calib", paste0(k, ".se_log"), se_log)
  add("calib", paste0(k, ".ci95_lo"), ci_lo)
  add("calib", paste0(k, ".ci95_hi"), ci_hi)
  add("calib", paste0(k, ".p030_point"), apply_lr(0.30, lr_pos))
  add("calib", paste0(k, ".p030_ci_lo"), apply_lr(0.30, ci_lo))
  add("calib", paste0(k, ".p030_ci_hi"), apply_lr(0.30, ci_hi))
}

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
cat(sprintf("SP2 rows compared: %d | max_abs_diff: %.3e\n", nrow(m), max_diff))
if (!all(m$pass)) {
  print(m[!m$pass, ])
  quit(status = 1)
}
cat("ALL SP2 CHECKS PASSED (max_abs_diff < 1e-12)\n")
print(sessionInfo())
