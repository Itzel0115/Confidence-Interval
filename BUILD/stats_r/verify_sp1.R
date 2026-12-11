# =============================================================================
# verify_sp1.R — SP1《月台上的三個人》R 獨立重算與 Python 交叉比對
#
# 只用 Base R（不依賴 jsonlite 或任何套件），與 Python 版程式碼無共用邏輯。
# 輸出：
#   BUILD/stats_r/sp1_r_check.csv      R 重算的全部數值
#   BUILD/stats_r/sp1_cross_check.csv  與 BUILD/stats_py/sp1_py_check.csv 逐列比對
# 通過條件：兩邊列集合完全一致、max_abs_diff < 1e-12、合約 §2.2 鎖定值（四位小數）全中。
#
# 用法：Rscript BUILD/stats_r/verify_sp1.R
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
py_csv     <- file.path(build_dir, "stats_py", "sp1_py_check.csv")
r_csv      <- file.path(script_dir, "sp1_r_check.csv")
cross_csv  <- file.path(script_dir, "sp1_cross_check.csv")
TOL        <- 1e-12

# ---- 1. 月台模型（S-01 相依聯合表） ------------------------------------------
CANDS <- c("A", "B", "C")
PRIOR <- c(A = 1/3, B = 1/3, C = 1/3)
EV <- list(
  E1 = list(pc = 0.50, pn = 0.25, obs = c(0, 0, 1)),
  E2 = list(pc = 0.90, pn = 0.40, obs = c(0, 1, 1)),
  E3 = list(pc = 0.90, pn = 0.30, obs = c(0, 1, 1)),
  E4 = list(pc = 0.85, pn = 0.15, obs = c(0, 1, 0))
)
EV_IDS <- names(EV)
JOINT <- rbind(
  "11" = c(0.88, 0.28),
  "10" = c(0.02, 0.12),
  "01" = c(0.02, 0.02),
  "00" = c(0.08, 0.58)
)
colnames(JOINT) <- c("courier", "not")

stopifnot(abs(colSums(JOINT) - 1) < 1e-15)
stopifnot(abs(sum(JOINT[c("11", "10"), "courier"]) - EV$E2$pc) < 1e-15,
          abs(sum(JOINT[c("11", "01"), "not"]) - EV$E3$pn) < 1e-15)

key_to_set <- function(key) if (key == "NONE") character(0) else strsplit(key, "+", fixed = TRUE)[[1]]

units_for <- function(acq, model) {
  both <- all(c("E2", "E3") %in% acq)
  u <- character(0)
  for (e in EV_IDS) {
    if (!(e %in% acq)) next
    if (both && e %in% c("E2", "E3")) {
      if (model == "dependent") { if (e == "E2") u <- c(u, "E23"); next }
      if (model == "fully_dependent") { if (e == "E2") u <- c(u, "E2"); next }
    }
    u <- c(u, e)
  }
  u
}

# 單元在某候選人上的觀測機率；outcome 為字元 "0"/"1" 或 "11"/"10"/"01"/"00"
unit_term <- function(unit, outcome, is_courier) {
  col <- if (is_courier) "courier" else "not"
  if (unit == "E23") return(JOINT[outcome, col])
  p <- if (is_courier) EV[[unit]]$pc else EV[[unit]]$pn
  if (outcome == "1") p else 1 - p
}

script_outcome <- function(unit, xi) {
  if (unit == "E23") return(paste0(EV$E2$obs[xi], EV$E3$obs[xi]))
  as.character(EV[[unit]]$obs[xi])
}

lik_script <- function(ci, units) {
  L <- 1
  for (u in units) for (xi in seq_along(CANDS)) L <- L * unit_term(u, script_outcome(u, xi), xi == ci)
  L
}

posterior <- function(acq, excluded = character(0), model = "dependent") {
  units <- units_for(acq, model)
  keep <- !(CANDS %in% excluded)
  w <- sapply(seq_along(CANDS), function(ci) PRIOR[ci] * lik_script(ci, units))
  w <- w[keep]
  names(w) <- CANDS[keep]
  w / sum(w)
}

# 事前期望命中率：E1 已觀測，對購買證據的所有可能觀測精確枚舉，選最大後驗
hit_rate <- function(buy, model = "dependent") {
  base <- posterior("E1", model = model)
  units <- units_for(buy, model)
  if (length(units) == 0) return(max(base))
  outs <- lapply(units, function(u) if (u == "E23") rownames(JOINT) else c("0", "1"))
  per_cand <- as.matrix(expand.grid(outs, stringsAsFactors = FALSE))  # 每位候選人一列觀測組合
  n <- nrow(per_cand)
  idx <- as.matrix(expand.grid(a = seq_len(n), b = seq_len(n), c = seq_len(n)))
  total <- 0
  for (r in seq_len(nrow(idx))) {
    best <- 0
    for (ci in seq_along(CANDS)) {
      p <- base[[ci]]
      for (xi in seq_along(CANDS)) {
        row <- per_cand[idx[r, xi], ]
        for (k in seq_along(units)) p <- p * unit_term(units[k], row[[k]], xi == ci)
      }
      if (p > best) best <- p
    }
    total <- total + best
  }
  total
}

# ---- 2. 出站概似比 -------------------------------------------------------------
EXIT_LR <- c(N = 0.40 / 0.70, S = 0.30 / 0.22, R = 0.20 / 0.06, C = 0.10 / 0.02)
follow_seq <- function(p0, cls) {
  odds <- p0 / (1 - p0) * cumprod(EXIT_LR[cls])
  unname(odds / (1 + odds))
}
SEQS <- list(arcade_R = c("R", "N", "N"), harbor_R = c("R", "R", "N", "N", "N"),
             arcade_S = c("S", "N", "N"), harbor_S = c("S", "R", "N", "N", "N"))

# ---- 3. 產出全部列 -------------------------------------------------------------
rows <- list()
add <- function(section, key, comp, value) {
  rows[[length(rows) + 1]] <<- data.frame(section = section, key = key, component = comp, value = value)
}
POST_KEYS <- c("NONE", "E1", "E1+E2", "E1+E3", "E1+E2+E3", "E1+E4", "E1+E2+E4", "E1+E3+E4", "E1+E2+E3+E4")
for (k in POST_KEYS) { p <- posterior(key_to_set(k)); for (c in names(p)) add("posterior", k, c, p[[c]]) }
for (k in c("E1+E2+E3", "E1+E2+E3+E4")) {
  p <- posterior(key_to_set(k), model = "independent")
  for (c in names(p)) add("posterior_independent_ref", k, c, p[[c]])
}
p <- posterior(key_to_set("E1+E2+E3"), model = "fully_dependent")
for (c in names(p)) add("posterior_fully_dependent_ref", "E1+E2+E3", c, p[[c]])
for (k in POST_KEYS[-1]) {
  s <- key_to_set(k)
  pc <- posterior(s, excluded = "C"); for (c in names(pc)) add("remedy_exclude_C", k, c, pc[[c]])
  pa <- posterior(s, excluded = "A"); for (c in names(pa)) add("remedy_exclude_A", k, c, pa[[c]])
}
for (k in POST_KEYS[-1]) add("prior_expected_hit_rate", k, "hit", hit_rate(setdiff(key_to_set(k), "E1")))
add("prior_expected_hit_rate_independent", "E1+E2+E3", "hit", hit_rate(c("E2", "E3"), "independent"))
for (e in EV_IDS) {
  add("evidence_lr", e, "yes", EV[[e]]$pc / EV[[e]]$pn)
  add("evidence_lr", e, "no", (1 - EV[[e]]$pc) / (1 - EV[[e]]$pn))
}
for (cl in c("N", "S", "R", "C")) add("exit_lr", cl, "lr", EXIT_LR[[cl]])
for (nm in names(SEQS)) {
  v <- follow_seq(0.25, SEQS[[nm]])
  for (i in seq_along(v)) add("exit_sequence", nm, as.character(i), v[i])
}
clock <- 60 + 5 * 0.1 + 60 + 5 * 0.1  # V8：E2 → 思考 5s → E3 → 思考 5s（現場 1/10）
add("timeline_v8", "E2_E3_think5", "clock_s", clock)
add("timeline_v8", "E2_E3_think5", "E4_preview_s", clock + 90)

# v2.1：熱身資料集 tram_log（獨立讀入 CSV，以 Base R 子集與彙總重算）
tram_csv <- file.path(script_dir, "tram_log.csv")
if (!file.exists(tram_csv)) stop("找不到 ", tram_csv, "（請先執行 python BUILD/stats_py/generate_truth.py）")
tram_log <- read.csv(tram_csv)
stopifnot(identical(names(tram_log), c("day", "delay_min")), all(tram_log$day == seq_len(nrow(tram_log))),
          all(tram_log$delay_min >= 0))
late <- subset(tram_log, delay_min >= 2)
add("tram_log", "summary", "n", nrow(tram_log))
add("tram_log", "summary", "late_count", nrow(late))
add("tram_log", "summary", "ontime_rate", mean(tram_log$delay_min < 2))
add("tram_log", "summary", "max_delay", max(tram_log$delay_min))
add("tram_log", "summary", "mean_delay", mean(tram_log$delay_min))
for (i in seq_len(nrow(late))) add("tram_log", "summary", paste0("late_day_", i), late$day[i])
cat(sprintf("[R] tram_log: n = %d, late_count = %d, ontime_rate = %.4f, max_delay = %.1f\n",
            nrow(tram_log), nrow(late), mean(tram_log$delay_min < 2), max(tram_log$delay_min)))

# v2.1：R 實作 2 的候選人權重向量（由單卡參數與聯合表獨立推導）
vec_lr <- function(e) {
  o <- EV[[e]]$obs
  ifelse(o == 1, EV[[e]]$pc / EV[[e]]$pn, (1 - EV[[e]]$pc) / (1 - EV[[e]]$pn))
}
VEC_NAMES <- c(E1 = "lr_pocket", E2 = "lr_gate", E3 = "lr_shoes", E4 = "lr_chip")
for (e in EV_IDS) { v <- vec_lr(e); for (i in 1:3) add("r_lab_vector", VEC_NAMES[[e]], CANDS[i], v[i]) }
joint_key <- paste0(EV$E2$obs, EV$E3$obs)
joint_employ <- JOINT[joint_key, "courier"] / JOINT[joint_key, "not"]
for (i in 1:3) add("r_lab_vector", "joint_employ", CANDS[i], joint_employ[i])
# 向量版後驗必須重現聯合模型（E1+E2+E3）
vp <- c(1, 1, 1) / 3 * vec_lr("E1") * joint_employ
stopifnot(max(abs(vp / sum(vp) - posterior(c("E1", "E2", "E3")))) < 1e-15)

r_df <- do.call(rbind, rows)
r_out <- r_df
r_out$value <- sprintf("%.17g", r_df$value)
write.csv(r_out, r_csv, row.names = FALSE, quote = FALSE, fileEncoding = "UTF-8")
cat(sprintf("[R] %d rows -> %s\n", nrow(r_df), r_csv))

# ---- 4. 合約 §2.2 鎖定值稽核（四位小數） ----------------------------------------
LOCKED <- list(
  "posterior|E1+E2+E3"            = c(0.0109, 0.2473, 0.7419),
  "posterior|E1+E2+E3+E4"         = c(0.0012, 0.9134, 0.0853),
  "posterior|E1+E4"               = c(0.0277, 0.8892, 0.0831),
  "posterior|E1+E2+E4"            = c(0.0021, 0.9126, 0.0853),
  "posterior|E1+E3+E4"            = c(0.0014, 0.9133, 0.0853),
  "remedy_exclude_C|E1+E2+E3"     = c(0.0420, 0.9580),
  "remedy_exclude_C|E1"           = c(0.5000, 0.5000),
  "remedy_exclude_C|E1+E4"        = c(0.0302, 0.9698),
  "remedy_exclude_A|E1+E4"        = c(0.9146, 0.0854),
  "prior_expected_hit_rate|E1+E2+E3" = 0.7856,
  "prior_expected_hit_rate|E1+E4"    = 0.8424,
  "prior_expected_hit_rate|E1+E3+E4" = 0.9097,
  "exit_sequence|harbor_R"        = c(0.5263, 0.7874, 0.6791, 0.5474, 0.4087),
  "exit_sequence|harbor_S"        = c(0.3125, 0.6024, 0.4640, 0.3310, 0.2204)
)
locked_fail <- character(0)
for (sk in names(LOCKED)) {
  parts <- strsplit(sk, "|", fixed = TRUE)[[1]]
  got <- r_df$value[r_df$section == parts[1] & r_df$key == parts[2]]
  if (length(got) != length(LOCKED[[sk]]) || any(abs(got - LOCKED[[sk]]) > 5e-5 + 1e-12))
    locked_fail <- c(locked_fail, sk)
}
ind <- r_df$value[r_df$section == "prior_expected_hit_rate_independent"]
if (round(ind, 3) != 0.859) locked_fail <- c(locked_fail, "independent_e23 != 0.859")
tl <- function(comp) r_df$value[r_df$section == "tram_log" & r_df$component == comp]
if (tl("n") != 90 || tl("late_count") != 2 || abs(tl("ontime_rate") - 88/90) > 1e-15)
  locked_fail <- c(locked_fail, "tram_log n/late_count/ontime_rate")

# ---- 5. 與 Python 交叉比對 ----------------------------------------------------
if (!file.exists(py_csv)) stop("找不到 Python 輸出：", py_csv, "（請先執行 python BUILD/stats_py/generate_truth.py）")
py_df <- read.csv(py_csv, colClasses = c("character", "character", "character", "numeric", "character"),
                  encoding = "UTF-8")
m <- merge(py_df[, c("section", "key", "component", "value", "exact")],
           r_df, by = c("section", "key", "component"), all = TRUE, suffixes = c("_py", "_r"))
m$abs_diff <- abs(m$value_py - m$value_r)
m$pass <- !is.na(m$abs_diff) & m$abs_diff < TOL
m <- m[order(m$section, m$key, m$component), ]
out <- data.frame(section = m$section, key = m$key, component = m$component,
                  py_value = sprintf("%.17g", m$value_py), r_value = sprintf("%.17g", m$value_r),
                  exact_fraction = m$exact, abs_diff = sprintf("%.3e", m$abs_diff),
                  pass = ifelse(m$pass, "TRUE", "FALSE"))
write.csv(out, cross_csv, row.names = FALSE, quote = FALSE, fileEncoding = "UTF-8")

n_missing <- sum(is.na(m$value_py) | is.na(m$value_r))
max_diff <- max(m$abs_diff, na.rm = TRUE)
cat(sprintf("[R] cross-check rows: %d | missing: %d | max_abs_diff: %.3e\n", nrow(m), n_missing, max_diff))
cat(sprintf("[R] locked-contract audit: %s\n", if (length(locked_fail)) paste(locked_fail, collapse = ", ") else "OK"))

ok <- n_missing == 0 && all(m$pass) && length(locked_fail) == 0
if (ok) {
  cat("ALL CHECKS PASSED (max_abs_diff < 1e-12)\n")
} else {
  cat("CHECKS FAILED\n")
  print(m[!m$pass, c("section", "key", "component", "value_py", "value_r", "abs_diff")])
}
cat("\n---- sessionInfo() ----\n")
print(sessionInfo())
if (!ok) quit(status = 1)
