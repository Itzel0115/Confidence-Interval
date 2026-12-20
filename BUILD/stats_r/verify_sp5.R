# =============================================================================
# verify_sp5.R ・ SP5《捷徑》／CH5 Base R 4.3.1 獨立重算與交叉比對
#
# 只用 Base R（零外部套件，不用 digest）。讀取 sp5_val600.csv（紅隼 600 列驗證表＋label_src＋示範名單）
# 與 sp5_region_gv7.csv（3,500 人港區人口），獨立重算：
#   Mann-Whitney AUC、128 種特徵開關消融、label_src 循環標籤、R1 交叉表、R2 單變數 lm、
#   10 參數仿製 OLS（lm）與線性錯誤仿製、克羅爾 0 到 3 筆、港區 PPV、純 Base R CRC32、
#   Poisson-binomial 動態規劃、努兒概似比、主賭廳對照、芬克貝氏天平與留一敏感度、PARTIAL 截斷，
# 並與 BUILD/stats_py/sp5_py_check.csv 逐列比對（通過門檻：max_abs_diff < 1e-12）。
#
# 用法：Rscript BUILD/stats_r/verify_sp5.R
#
# 狀態（2026-12-14，第二輪第一批之後；計算與通過門檻未改）：
#   現役：驗證表、AUC、消融、R1 交叉表、R2 單變數 lm、仿製 OLS、克羅爾補登、港區 PPV、CRC32、循環標籤、PARTIAL 截斷。
#   歷史：舊 R4 的 Poisson-binomial 動態規劃、努兒概似比與主賭廳對照；舊 R5 的芬克天平固定數字與留一敏感度。
#         遊戲主線已改用玩家自己的十二手紀錄，這些參考值留作紀錄，仍照常重算比對。
#   不在本檔：第五章現役的 R4（逐手公平勝率與累積參考值）與 R5（兩張卡與單張卡的事後機率），以匯出的 sp5_session.R 重跑核對。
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
py_csv     <- file.path(build_dir, "stats_py", "sp5_py_check.csv")
r_csv      <- file.path(script_dir, "sp5_r_check.csv")
cross_csv  <- file.path(script_dir, "sp5_cross_check.csv")
val_csv    <- file.path(script_dir, "sp5_val600.csv")
reg_csv    <- file.path(script_dir, "sp5_region_gv7.csv")
TOL        <- 1e-12
THR        <- 0.8

rows <- list()
add <- function(section, key, val) {
  rows[[length(rows) + 1]] <<- data.frame(section = section, key = key, r_value = as.numeric(val))
}

chr_cols <- c(label_src = "character", demo_ref = "character", gt_key = "character", gt_kind = "character")
val <- read.csv(val_csv, fileEncoding = "UTF-8", colClasses = chr_cols, na.strings = character(0))
reg <- read.csv(reg_csv, fileEncoding = "UTF-8", colClasses = c(gt_kind = "character"))
stopifnot(nrow(val) == 600, sum(val$label) == 300, nrow(reg) == 3500)

FEATURES <- c("gv7_n", "trips_12m", "oneway_ratio", "pay_corp", "lead_days", "refund_rate", "loyalty")
OTHER6   <- c("trips_12m", "oneway_ratio", "pay_corp", "lead_days", "refund_rate", "loyalty")
s   <- val$kestrel_score
y   <- val$label
g   <- val$gv7_n
src <- val$label_src
neg <- s[y == 0]

auc_mw <- function(p, q) (sum(outer(p, q, ">")) + 0.5 * sum(outer(p, q, "=="))) / (length(p) * length(q))
np_round3 <- function(x) {             # 與 numpy.round(x, 3) 相同：x*1000 後偶數捨入
  v <- x * 1000; f <- floor(v); d <- v - f
  r <- ifelse(d > 0.5, f + 1, ifelse(d < 0.5, f, ifelse(f %% 2 == 0, f, f + 1)))
  r / 1000
}
sigm <- function(x) 1 / (1 + exp(-x))
kestrel_logit <- function(d) {
  -4.6 + 3.2 * (d$gv7_n >= 1) + 1.2 * pmin(d$gv7_n, 3) + 0.10 * d$trips_12m +
    1.5 * d$oneway_ratio + 0.8 * d$pay_corp - 0.05 * d$lead_days
}
score_of <- function(d) np_round3(sigm(kestrel_logit(d)))
logit <- function(p) log(p / (1 - p))

# ---- 1. 分數重算（真值函數）與基本效能 -------------------------------------------
stopifnot(identical(score_of(val), s))
add("v01", "auc", auc_mw(s[y == 1], neg))
abl <- numeric(128)
for (mask in 0:127) {
  d <- val[, FEATURES]
  for (j in seq_along(FEATURES)) if (bitwAnd(mask, bitwShiftL(1L, j - 1L)) > 0) d[[FEATURES[j]]] <- 0
  sa <- score_of(d)
  abl[mask + 1] <- auc_mw(sa[1:300], sa[301:600])
  add("ablation", sprintf("mask%03d", mask), abl[mask + 1])
}
add("v02", "auc_ablation_gv7", abl[2])
add("v04", "tp05", sum(y == 1 & s >= 0.5)); add("v04", "fp05", sum(y == 0 & s >= 0.5))
add("v04", "tp08", sum(y == 1 & s >= 0.8)); add("v04", "fp08", sum(y == 0 & s >= 0.8))

isC <- src == "C"; isP <- src == "P"
add("v05", "C", sum(isC)); add("v05", "P", sum(isP))
add("v05", "C_gv", sum(isC & g > 0)); add("v05", "P_gv", sum(isP & g > 0))
add("v05", "C_hit08", sum(isC & s >= 0.8)); add("v05", "P_hit08", sum(isP & s >= 0.8))
add("v06", "auc_C", auc_mw(s[isC], neg)); add("v06", "auc_P", auc_mw(s[isP], neg))
tab_src <- table(src[y == 1], g[y == 1] > 0)
stopifnot(tab_src["P", "FALSE"] == 0, tab_src["C", "FALSE"] == 21)

ord <- order(-s, val$row)
stopifnot(identical(val$rank[ord], 1:600))
add("cliff", "rank_hi", 279); add("cliff", "score_hi", s[ord[279]]); add("cliff", "row_hi", val$row[ord[279]])
add("cliff", "rank_lo", 280); add("cliff", "score_lo", s[ord[280]]); add("cliff", "row_lo", val$row[ord[280]])

# ---- 2. R1 交叉表與分組均分 ----------------------------------------------------------
tab_gv7 <- table(y, g > 0)
add("r1", "neg_gv", tab_gv7["0", "TRUE"]); add("r1", "neg_nogv", tab_gv7["0", "FALSE"])
add("r1", "pos_gv", tab_gv7["1", "TRUE"]); add("r1", "pos_nogv", tab_gv7["1", "FALSE"])
mean_gv7 <- tapply(s, g > 0, mean)
add("r1", "mean_nogv", mean_gv7[["FALSE"]]); add("r1", "mean_gv", mean_gv7[["TRUE"]])
add("r1", "max_nogv", max(s[g == 0])); add("r1", "max_nogv_pos", max(s[g == 0 & y == 1])); add("r1", "min_gv", min(s[g > 0]))

# ---- 3. R2 單變數 lm 與 10 參數仿製品 ------------------------------------------------
mid <- s >= 0.01 & s <= 0.99
val_mid <- data.frame(logit_s = logit(s[mid]), gv7_cap = pmin(g[mid], 3))
fit_gv7 <- lm(logit_s ~ gv7_cap, data = val_mid)
add("r2", "n_mid", sum(mid)); add("r2", "intercept", coef(fit_gv7)[[1]]); add("r2", "slope", coef(fit_gv7)[[2]])
add("r2", "r2", summary(fit_gv7)$r.squared)

dummies <- function(d) data.frame(gv7_1 = as.numeric(d$gv7_n == 1), gv7_2 = as.numeric(d$gv7_n == 2), gv7_3p = as.numeric(d$gv7_n >= 3))
mk_frame <- function(d, kind) {
  base <- d[, OTHER6]
  if (kind == "cat") return(cbind(dummies(d), base))
  if (kind == "cat_rel") return(cbind(data.frame(g2_rel = as.numeric(d$gv7_n == 2), g3p_rel = as.numeric(d$gv7_n >= 3)), base))
  if (kind == "cat_rel2") return(cbind(data.frame(g3p_rel = as.numeric(d$gv7_n >= 3)), base))
  cbind(data.frame(gv7_n = as.numeric(d$gv7_n)), base)
}
fit_mimic <- function(d, kind) {
  m <- d$kestrel_score >= 0.01 & d$kestrel_score <= 0.99
  fr <- mk_frame(d[m, ], kind)
  fr$ls <- logit(d$kestrel_score[m])
  fit <- lm(ls ~ ., data = fr)
  stopifnot(!anyNA(coef(fit)))
  list(fit = fit, n = sum(m))
}
predict_mimic <- function(fit, d, kind) sigm(as.vector(cbind(1, as.matrix(mk_frame(d, kind))) %*% coef(fit)))

mm <- fit_mimic(val, "cat")
b <- coef(mm$fit)
names(b)[1] <- "intercept"
mimic_coef <- b
for (k in names(b)) add("v17", paste0("coef.", k), b[[k]])
add("v17", "r2", summary(mm$fit)$r.squared); add("v17", "n", mm$n)
add("v17", "mae", mean(abs(predict_mimic(mm$fit, val, "cat") - s)))

kroll_l <- function(cf) cf[["intercept"]] + cf[["trips_12m"]] * 3 + cf[["oneway_ratio"]] * 0.10 + cf[["lead_days"]] * 20
lin <- fit_mimic(val, "lin")
bl <- coef(lin$fit); names(bl)[1] <- "intercept"
for (k in names(bl)) add("v18", paste0("coef.", k), bl[[k]])
add("v18", "mae", mean(abs(predict_mimic(lin$fit, val, "lin") - s)))
for (n in 0:3) add("v18", paste0("kroll", n), sigm(kroll_l(bl) + bl[["gv7_n"]] * n))

kroll_scores <- sigm(kroll_l(b) + c(0, b[["gv7_1"]], b[["gv7_2"]], b[["gv7_3p"]]))
for (i in 0:3) add("r6", paste0("kroll_mimic", i), kroll_scores[i + 1])
kd <- data.frame(gv7_n = 0:3, trips_12m = 3, oneway_ratio = 0.10, pay_corp = 0, lead_days = 20)
kt <- sigm(kestrel_logit(kd))
for (i in 0:3) add("r6", paste0("kroll_true", i), kt[i + 1])
add("r6", "cross_at", which(kroll_scores >= THR)[1] - 1)

# ---- 4. R3 港區人口 PPV ---------------------------------------------------------------
stopifnot(identical(score_of(reg), reg$kestrel_score))
rs <- reg$kestrel_score
hold <- reg$gv7_n > 0; flag <- rs >= THR
ours <- reg$gt_kind == "officer"; civ <- reg$gt_kind == "civil"; trav <- reg$gt_kind == "traveler"
region_gv7 <- data.frame(group = ifelse(ours[hold], "ours", "civil"), kestrel_score = rs[hold], flagged = flag[hold])
tab_reg <- table(region_gv7$group, region_gv7$flagged)
ppv_reg <- sum(region_gv7$group == "ours" & region_gv7$flagged) / sum(region_gv7$flagged)
add("v09", "n", nrow(reg)); add("v09", "holders", sum(hold)); add("v09", "ours_hold", sum(ours & hold))
add("v09", "civil_hold", sum(civ & hold)); add("v09", "ours_total", sum(ours)); add("v09", "flagged", sum(flag))
add("v09", "flag_ours", sum(ours & hold & flag)); add("v09", "flag_civil", tab_reg["civil", "TRUE"])
add("v09", "flag_traveler", sum(trav & flag)); add("v09", "ppv", ppv_reg)
add("v09", "sens_ours", sum(ours & hold & flag) / sum(ours)); add("v09", "traveler_max", max(rs[trav]))
add("v09", "civil_min_flagged_score", min(rs[civ & flag])); add("v09", "civil_max_unflagged_score", max(rs[civ & !flag]))

# ---- 5. 純 Base R CRC32（IEEE 802.3，反射多項式 0xEDB88320；以兩個 16 位元半字運算） --------
crc32 <- function(key) {
  hi <- 65535L; lo <- 65535L
  for (byte in as.integer(charToRaw(enc2utf8(key)))) {
    lo <- bitwXor(lo, byte)
    for (k in 1:8) {
      lsb <- bitwAnd(lo, 1L)
      lo <- bitwOr(bitwShiftR(lo, 1L), bitwShiftL(bitwAnd(hi, 1L), 15L))
      hi <- bitwShiftR(hi, 1L)
      if (lsb == 1L) { hi <- bitwXor(hi, 0xEDB8L); lo <- bitwXor(lo, 0x8320L) }
    }
  }
  hi <- bitwXor(hi, 65535L); lo <- bitwXor(lo, 65535L)
  list(hex = sprintf("%04x%04x", hi, lo), value = hi * 65536 + lo)
}
hexval <- function(h) sum((match(strsplit(h, "")[[1]], c(0:9, letters[1:6])) - 1) * 16^(7:0))
demo <- val[val$demo_ref != "", ]
demo <- demo[order(demo$demo_order), ]
stopifnot(nrow(demo) == 20, length(unique(demo$demo_ref)) == 20)
for (i in seq_len(nrow(demo))) stopifnot(crc32(demo$gt_key[i])$hex == demo$demo_ref[i])
o <- val[val$row == 94, ]
stopifnot(o$demo_ref == "cd9d78c4", crc32("LIND|OSCAR|1972-06-02")$hex == "cd9d78c4", o$label_src == "P")
add("v07", "oscar_row", o$row); add("v07", "oscar_rank", o$rank); add("v07", "oscar_score", o$kestrel_score); add("v07", "oscar_gv7", o$gv7_n)
crc_cases <- c(ok = "LIND|OSCAR|1972-06-02", swap = "OSCAR|LIND|1972-06-02", lower = "lind|oscar|1972-06-02",
               slash = "LIND|OSCAR|1972/06/02", dmy = "LIND|OSCAR|02-06-1972", oskar = "LIND|OSKAR|1972-06-02",
               v2_canon = "LIND|OSKAR|1983-06-02", space = "LIND | OSCAR | 1972-06-02")
for (k in names(crc_cases)) {
  cc <- crc32(crc_cases[[k]])
  add("crc", paste0(k, ".value"), cc$value)
  add("crc", paste0(k, ".hits"), sum(demo$demo_ref == cc$hex))
}
for (i in seq_len(nrow(demo))) {
  add("demo", sprintf("d%02d.row", demo$demo_order[i]), demo$row[i])
  add("demo", sprintf("d%02d.ref", demo$demo_order[i]), hexval(demo$demo_ref[i]))
}

# ---- 6. R4 藍廳：Poisson-binomial 動態規劃與努兒概似比 ----------------------------------
p_fair <- c(16/35, 4/17, 5/11, 8/31, 1/3, 7/29, 11/27, 4/13, 3/8, 7/23, 4/11, 3/10)
q_noor <- c(424/595, 208/583, 247/400, 212/465, 205/319, 31/82, 77/117, 236/525, 57/92, 371/836, 19/45, 99/190)
won    <- c(1, 0, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1)
main_p <- c(4/5, 10/17, 8/31, 11/15, 19/29, 15/28, 8/27, 7/13, 16/25, 17/24, 10/23, 2/11, 1/3, 1/5, 2/19, 13/18, 2/17, 13/16, 4/5, 2/7, 2/3)
main_y <- c(1, 0, 0, 1, 1, 1, 0, 0, 0, 1, 1, 0, 1, 0, 0, 0, 0, 1, 1, 1, 1)
pb <- function(p) {
  f <- 1
  for (x in p) f <- c(f * (1 - x), 0) + c(0, f * x)
  f
}
tail_pb <- function(p, x) sum(pb(p)[(x + 1):(length(p) + 1)])
f12 <- pb(p_fair)
lr_vec <- ifelse(won == 1, q_noor / p_fair, (1 - q_noor) / (1 - p_fair))
add("v10", "wins", sum(won)); add("v10", "exp_wins", sum(p_fair)); add("v10", "tail", sum(f12[10:13]))
add("v10", "p_eq9", f12[10]); add("v10", "tail10", sum(f12[11:13])); add("v10", "mid_p", sum(f12[11:13]) + 0.5 * f12[10])
add("v10", "lr", prod(lr_vec)); add("v10", "lr_flipped", prod(1 / lr_vec))
add("v10", "naive", sum(dbinom(9:12, 12, 0.5)))
add("v10", "exp_q", sum(q_noor)); add("v10", "tail_q", tail_pb(q_noor, 9))
add("v10", "main_wins", sum(main_y)); add("v10", "main_exp", sum(main_p)); add("v10", "main_tail", tail_pb(main_p, sum(main_y)))
cl <- cumprod(lr_vec)
for (i in 1:12) add("v10b", sprintf("cum_lr%02d", i), cl[i])
for (i in 1:12) add("v10", sprintf("cum_tail%02d", i), tail_pb(p_fair[1:i], sum(won[1:i])))
for (i in 0:12) add("v10", sprintf("pb%02d", i), f12[i + 1])
stopifnot(abs((1 - pbinom(8, 12, 0.5)) - sum(dbinom(9:12, 12, 0.5))) < 1e-15)

# ---- 7. R5 芬克貝氏天平 -----------------------------------------------------------------
ev_fink <- data.frame(id = c("EV-1", "EV-2", "EV-3", "EV-4"), p_h1 = c(0.15, 0.70, 0.30, 0.80), p_h2 = c(0.90, 0.90, 0.95, 0.95))
post <- function(lr, prior = 0.30, flip = FALSE) {
  odds0 <- prior / (1 - prior)
  o <- if (flip) odds0 * prod(lr) else odds0 / prod(lr)
  o / (1 + o)
}
lr_f <- ev_fink$p_h2 / ev_fink$p_h1
lr3 <- lr_f[1:3]
add("v14", "lr_prod", prod(lr3)); add("v14", "post_all", post(lr3)); add("v14", "post_flipped", post(lr3, flip = TRUE))
add("v14", "post_four", post(lr_f))
for (j in 1:3) add("v14", paste0("post_no", j), post(lr3[-j]))
for (j in 1:4) add("v14", paste0("post4_no", j), post(lr_f[-j]))
o_need <- (0.1 / 0.9) * prod(lr3)
add("v14", "prior_breakeven", o_need / (1 + o_need))

# ---- 8. PARTIAL：依名次截斷擷取 -----------------------------------------------------------
partial <- function(n) {
  cap <- val[val$rank <= n, ]
  pre <- paste0("p", n)
  gg <- cap$gv7_n
  add(pre, "n", n); add(pre, "pos", sum(cap$label)); add(pre, "neg", sum(cap$label == 0)); add(pre, "gv_any", sum(gg >= 1))
  add(pre, "g1", sum(gg == 1)); add(pre, "g2", sum(gg == 2)); add(pre, "g3p", sum(gg >= 3))
  add(pre, "neg_gv", sum(cap$label == 0 & gg >= 1)); add(pre, "min_score", min(cap$kestrel_score)); add(pre, "max_score", max(cap$kestrel_score))
  add(pre, "C", sum(cap$label_src == "C")); add(pre, "P", sum(cap$label_src == "P"))
  add(pre, "demo_pos", sum(cap$demo_ref != "" & cap$label == 1))
  kind <- if (any(gg == 0)) "cat" else if (any(gg == 1)) "cat_rel" else "cat_rel2"
  fm <- fit_mimic(cap, kind)
  cf <- coef(fm$fit)
  names(cf)[1] <- switch(kind, cat = "intercept", cat_rel = "g1_base", cat_rel2 = "g2_base")
  add(pre, "mimic_n", fm$n); add(pre, "r2", summary(fm$fit)$r.squared)
  for (k in names(cf)) add(pre, paste0("coef.", k), cf[[k]])
  if (kind == "cat_rel") {
    other <- cf[["trips_12m"]] * cap$trips_12m + cf[["oneway_ratio"]] * cap$oneway_ratio + cf[["pay_corp"]] * cap$pay_corp +
      cf[["lead_days"]] * cap$lead_days + cf[["refund_rate"]] * cap$refund_rate + cf[["loyalty"]] * cap$loyalty
    add(pre, "lower_g1", min(sigm(cf[["g1_base"]] + other)))
    add(pre, "other_range", quantile(other, 0.95, names = FALSE) - quantile(other, 0.05, names = FALSE))
    add(pre, "kroll3", sigm(cf[["g1_base"]] + cf[["g3p_rel"]] + cf[["trips_12m"]] * 3 + cf[["oneway_ratio"]] * 0.10 + cf[["lead_days"]] * 20))
  } else if (kind == "cat_rel2") {
    add(pre, "kroll3", sigm(cf[["g2_base"]] + cf[["g3p_rel"]] + cf[["trips_12m"]] * 3 + cf[["oneway_ratio"]] * 0.10 + cf[["lead_days"]] * 20))
  } else {
    X0 <- cbind(1, as.matrix(mk_frame(val, "cat")))
    X0[, 2:4] <- 0
    sa <- sigm(as.vector(X0 %*% cf))
    add(pre, "mimic_ablation_auc", auc_mw(sa[1:300], sa[301:600]))
    add(pre, "kroll3", sigm(kroll_l(cf) + cf[["gv7_3p"]]))
  }
}
partial(266); partial(200); partial(400)
add("v12", "cliff_weight", mean(logit(s[val$rank <= 279])) - mean(logit(s[val$rank >= 280])))
add("v20", "auc_all_equal", auc_mw(rep(0.5, 300), rep(0.5, 300)))
add("v21", "auc_hand6", auc_mw(c(0.995, 0.978, 0.092), c(0.136, 0.046, 0.019)))

# ---- 9. 寫出與比對 ------------------------------------------------------------------------
r_df <- do.call(rbind, rows)
write.csv(r_df, r_csv, row.names = FALSE)

py_df <- read.csv(py_csv)
m <- merge(py_df, r_df, by = c("section", "key"), all = TRUE)
if (nrow(m) != nrow(py_df) || nrow(m) != nrow(r_df) || anyNA(m$py_value) || anyNA(m$r_value)) {
  print(m[is.na(m$py_value) | is.na(m$r_value), ])
  stop("Row mismatch between Python and R check tables!")
}
m$abs_diff <- abs(m$py_value - m$r_value)
m$pass <- m$abs_diff < TOL
write.csv(m, cross_csv, row.names = FALSE)

max_diff <- max(m$abs_diff)
cat(sprintf("SP5 rows compared: %d | max_abs_diff: %.3e\n", nrow(m), max_diff))
cat(sprintf("AUC %.4f | ablation %.4f | C %d/%d AUC_C %.3f | region %d = %d + %d PPV %.4f | oscar %s %.3f\n",
            auc_mw(s[y == 1], neg), abl[2], sum(isC & g > 0), sum(isC), auc_mw(s[isC], neg),
            sum(flag), sum(ours & hold & flag), tab_reg["civil", "TRUE"], ppv_reg, o$demo_ref, o$kestrel_score))
cat(sprintf("blue tail %.6f lr %.2f naive %.4f main %.3f | fink %.4f no1 %.4f | kroll %s | mimic MAE %.5f\n",
            sum(f12[10:13]), prod(lr_vec), sum(dbinom(9:12, 12, 0.5)), tail_pb(main_p, 11), post(lr3), post(lr3[-1]),
            paste(sprintf("%.3f", kroll_scores), collapse = "/"), mean(abs(predict_mimic(mm$fit, val, "cat") - s))))
if (!all(m$pass)) {
  print(m[!m$pass, ])
  quit(status = 1)
}
cat("ALL SP5 CHECKS PASSED (max_abs_diff < 1e-12)\n")
cat(R.version.string, "\n")
