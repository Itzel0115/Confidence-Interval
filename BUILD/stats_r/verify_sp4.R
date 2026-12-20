# =============================================================================
# verify_sp4.R — SP4《兩位阿爾托博士》／CH4 Base R 4.3.1 獨立重算與交叉比對
#
# 只用 Base R（不依賴任何外掛套件）。全程為誠實合成規則資料（PROJECT_BOARD F6），
# 讀取 kestrel_val600.csv（紅隼 600 列驗證集）與 sp4_ref_inputs.csv（船艙圖、追兵軌跡、
# 斷訊似然、港區路段、夜車時刻、保險情境），獨立重算：
#   R1–R6 全部數值、驗證集混淆矩陣／校準表／斷崖、夜車預測表、斷訊貝氏表、
#   船內 HMM 轉移與 P1–P4 路線風險、對數常態路段表、開合橋固定格點 Simpson 積分、追趕機率，
# 並與 BUILD/stats_py/sp4_py_check.csv 逐列比對（通過門檻：max_abs_diff < 1e-12）。
#
# 用法：Rscript BUILD/stats_r/verify_sp4.R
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
py_csv     <- file.path(build_dir, "stats_py", "sp4_py_check.csv")
r_csv      <- file.path(script_dir, "sp4_r_check.csv")
cross_csv  <- file.path(script_dir, "sp4_cross_check.csv")
val_csv    <- file.path(script_dir, "kestrel_val600.csv")
inp_csv    <- file.path(script_dir, "sp4_ref_inputs.csv")
TOL        <- 1e-12

rows <- list()
add <- function(section, key, val) {
  rows[[length(rows) + 1]] <<- data.frame(section = section, key = key, r_value = as.numeric(val))
}

val <- read.csv(val_csv, fileEncoding = "UTF-8")
inp <- read.csv(inp_csv, fileEncoding = "UTF-8", colClasses = c("character", "character", "character", "character", "numeric"))
inp$v1[is.na(inp$v1)] <- ""
inp$v2[is.na(inp$v2)] <- ""
tab <- function(name) inp[inp$table == name, , drop = FALSE]
num <- function(name, key) { t <- tab(name); t$num[t$key == key] }
words <- function(s) strsplit(s, " ", fixed = TRUE)[[1]]
Z95 <- qnorm(0.95)

# ---- 1. 紅隼驗證集 -------------------------------------------------------------
stopifnot(nrow(val) == 600, sum(val$label) == 300)
s   <- val$kestrel_score
y   <- val$label
pos <- s[y == 1]
neg <- s[y == 0]
auc_mw <- function(p, q) (sum(outer(p, q, ">")) + 0.5 * sum(outer(p, q, "=="))) / (length(p) * length(q))

np_round3 <- function(x) {             # 與 numpy.round(x, 3) 相同：x*1000 後偶數捨入
  v <- x * 1000; f <- floor(v); d <- v - f
  r <- ifelse(d > 0.5, f + 1, ifelse(d < 0.5, f, ifelse(f %% 2 == 0, f, f + 1)))
  r / 1000
}
kestrel_logit <- function(d) {
  -4.6 + 3.2 * (d$gv7_n >= 1) + 1.2 * pmin(d$gv7_n, 3) + 0.10 * d$trips_12m +
    1.5 * d$oneway_ratio + 0.8 * d$pay_corp - 0.05 * d$lead_days
}
stopifnot(all(np_round3(1 / (1 + exp(-kestrel_logit(val)))) == s))   # 分數可由規則重現
abl <- val; abl$gv7_n <- 0
s_abl <- np_round3(1 / (1 + exp(-kestrel_logit(abl))))
gv0 <- s[y == 1 & val$gv7_n == 0]

add("kestrel", "auc", auc_mw(pos, neg))
add("kestrel", "auc_gv0_vs_neg", auc_mw(gv0, neg))
add("kestrel", "auc_ablation", auc_mw(s_abl[y == 1], s_abl[y == 0]))

cal_n <- cal_pos <- cal_mean <- cal_obs <- numeric(10)
for (k in 0:9) {
  lo <- k / 10; hi <- (k + 1) / 10
  sel <- (s >= lo & s < hi) | (k == 9 & s == 1.0)
  cal_n[k + 1] <- sum(sel); cal_pos[k + 1] <- sum(y[sel])
  if (cal_n[k + 1] > 0) { cal_mean[k + 1] <- mean(s[sel]); cal_obs[k + 1] <- cal_pos[k + 1] / cal_n[k + 1] }
}
nz <- cal_n > 0
add("kestrel", "brier", mean((s - y)^2))
add("kestrel", "ece", sum(cal_n[nz] / 600 * abs(cal_mean[nz] - cal_obs[nz])))
add("kestrel", "pos_gv_min", min(s[y == 1 & val$gv7_n >= 1]))
add("kestrel", "neg_max", max(neg))
add("kestrel", "neg_min", min(neg))
add("kestrel", "n_pos_gv", sum(y == 1 & val$gv7_n >= 1))
add("kestrel", "n_gv0_pos", length(gv0))

confusion <- function(thr) {
  tp <- sum(y == 1 & s >= thr); fp <- sum(y == 0 & s >= thr)
  c(TP = tp, FN = 300 - tp, FP = fp, TN = 300 - fp, sens = tp / 300, spec = (300 - fp) / 300,
    ppv = if (tp + fp > 0) tp / (tp + fp) else 0, acc = (tp + 300 - fp) / 600)
}
for (cm in list(c("cm05", 0.5), c("cm08", 0.8))) {
  v <- confusion(as.numeric(cm[2]))
  for (nm in names(v)) add("kestrel", paste0(cm[1], ".", nm), v[[nm]])
}
for (k in 1:10) {
  add("kestrel", sprintf("cal%02d.n", k), cal_n[k])
  add("kestrel", sprintf("cal%02d.pos", k), cal_pos[k])
  if (cal_n[k] > 0) {
    add("kestrel", sprintf("cal%02d.mean", k), cal_mean[k])
    add("kestrel", sprintf("cal%02d.obs", k), cal_obs[k])
  }
}
ord <- order(-s, val$row)
stopifnot(all(val$rank[ord] == seq_len(600)))
sc <- s[ord]
gaps <- sc[-600] - sc[-1]
gi <- which.max(gaps)
add("kestrel", "cliff.rank_hi", gi);       add("kestrel", "cliff.score_hi", sc[gi])
add("kestrel", "cliff.row_hi", val$row[ord][gi])
add("kestrel", "cliff.rank_lo", gi + 1);   add("kestrel", "cliff.score_lo", sc[gi + 1])
add("kestrel", "cliff.row_lo", val$row[ord][gi + 1])
add("kestrel", "cliff.gap", gaps[gi])
for (rid in c(248, 55, 336)) add("kestrel", sprintf("case%d.score", rid), s[val$row == rid])

thr_all <- sort(unique(s), decreasing = TRUE)
add("kestrel", "roc_n", length(thr_all) + 1)
add("kestrel", "roc@1.0.fpr", 0); add("kestrel", "roc@1.0.tpr", 0)
for (t in c("0.613", "0.076", "0.073", "0.063", "0.047", "0.005")) {
  v <- confusion(as.numeric(t))
  add("kestrel", paste0("roc@", t, ".fpr"), v[["FP"]] / 300)
  add("kestrel", paste0("roc@", t, ".tpr"), v[["TP"]] / 300)
}

# ---- R6：擷取到的前 n 列 → 中段人數與最大斷層 ---------------------------------
kestrel_cap <- val[ord, ]
for (n in c(600, 540, 500, 400, 340, 280, 279, 266, 200)) {
  scores  <- sort(kestrel_cap$kestrel_score[1:n], decreasing = TRUE)
  mid_cnt <- sum(scores >= 0.2 & scores < 0.6)
  max_gap <- max(abs(diff(scores)))
  add("r6", sprintf("cap%d.mid_cnt", n), mid_cnt)
  add("r6", sprintf("cap%d.max_gap", n), max_gap)
  add("r6", sprintf("cap%d.min_score", n), min(scores))
}

# ---- 2. N37 夜車 ----------------------------------------------------------------
late  <- tab("train")$num                       # 52 47 36 26 17
MU_SEG <- -4; SD_SEG <- 5; TAXI <- 12; SD_TAXI <- 3; WALK_LIB <- 4; WALK_GANG <- 1
ARR_SCHED <- 21 * 60 + 30; T2205 <- 22 * 60 + 5; T2158 <- 21 * 60 + 58
deltas <- diff(late)
forecast <- function(lt, rem, mode = "model", obs = numeric(0), tau = NA, known = NA) {
  if (!is.na(known)) { arr <- known; vr <- 0 } else {
    if (mode == "model") { mu <- lt + rem * MU_SEG; vr <- rem * SD_SEG^2 }
    if (mode == "trend") { n <- length(obs); xb <- sum(obs) / n
      mu <- lt + rem * xb; vr <- rem * SD_SEG^2 + rem^2 * SD_SEG^2 / n }
    if (mode == "bayes") { n <- length(obs); prec <- 1 / tau^2 + n / SD_SEG^2
      mpost <- (MU_SEG / tau^2 + sum(obs) / SD_SEG^2) / prec
      mu <- lt + rem * mpost; vr <- rem * SD_SEG^2 + rem^2 / prec }
    arr <- ARR_SCHED + mu
  }
  sd_lib <- sqrt(vr + SD_TAXI^2)
  lib <- arr + TAXI + WALK_LIB; gang <- arr + TAXI + WALK_GANG
  c(arr = arr, sd_arr = sqrt(vr), lib = lib, sd_lib = sd_lib, lo90 = lib - Z95 * sd_lib, hi90 = lib + Z95 * sd_lib,
    p2205 = pnorm(T2205, lib, sd_lib), gang = gang, p_gang_2158 = pnorm(T2158, gang, sd_lib))
}
fc <- list(
  brunn_model = forecast(late[1], 4), kaiser_model = forecast(late[2], 3), vaern_model = forecast(late[3], 2),
  vaern_trend = forecast(late[3], 2, "trend", deltas[1:2]), lund_model = forecast(late[4], 1),
  lund_trend = forecast(late[4], 1, "trend", deltas[1:3]), lund_tau3 = forecast(late[4], 1, "bayes", deltas[1:3], tau = 3),
  central_known = forecast(late[5], 0, known = ARR_SCHED + late[5]))
for (nm in names(fc)) for (k in names(fc[[nm]])) add("train", paste0(nm, ".", k), fc[[nm]][[k]])
obs3 <- deltas[1:3]; rbar <- sum(obs3 - MU_SEG) / 3
add("train", "diag.mean_delta3", sum(obs3) / 3)
add("train", "diag.sample_sd3", sd(obs3))
add("train", "diag.mean_resid3", rbar)
add("train", "diag.z_resid3", rbar / (SD_SEG / sqrt(3)))
add("train", "diag.p_one_sided", pnorm(rbar / (SD_SEG / sqrt(3))))
add("train", "diag.tau3_post_mean", (MU_SEG / 9 + sum(obs3) / 25) / (1 / 9 + 3 / 25))

# ---- R2：倫德站更新 -------------------------------------------------------------
delta <- c(-5, -11, -10); late_lund <- 26; sd_seg <- 5; sd_taxi <- 3
d_bar    <- mean(delta)
lib_mean <- 21 * 60 + 30 + late_lund + d_bar + 12 + 4
sd_lib   <- sqrt(sd_seg^2 + sd_seg^2 / length(delta) + sd_taxi^2)
p_2205   <- pnorm(22 * 60 + 5, mean = lib_mean, sd = sd_lib)
sched_mean <- 21 * 60 + 30 + late_lund - 4 + 16; sched_sd <- sqrt(sd_seg^2 + sd_taxi^2)
add("r2", "d_bar", d_bar); add("r2", "lib_mean", lib_mean); add("r2", "sd_lib", sd_lib); add("r2", "p_2205", p_2205)
add("r2", "sched_mean", sched_mean); add("r2", "sched_sd", sched_sd)
add("r2", "p_2205_sched", pnorm(22 * 60 + 5, sched_mean, sched_sd))
add("r2", "sd_lib_no_n", sqrt(sd_seg^2 + sd_seg^2 + sd_taxi^2))
add("r2", "sd_lib_no_taxi", sqrt(sd_seg^2 + sd_seg^2 / 3))
# 第二輪 R2（場二頁尾，製作人選甲）：時間寫成 21:00 之後幾分鐘
back <- c(5, 11, 10)
arrive <- 30 + 26 - mean(back)
gang <- arrive + 13
lib <- arrive + 16
sd_all <- sqrt(5^2 + 5^2 / 3 + 3^2)
p_before <- pnorm(65, mean = lib, sd = sd_all)
earliest <- qnorm(0.05, mean = gang, sd = sd_all)
old_gang <- 30 + 26 - 4 + 13; old_sd <- sqrt(5^2 + 3^2)
add("r2", "back_mean", mean(back)); add("r2", "arrive", arrive); add("r2", "gang", gang); add("r2", "lib", lib)
add("r2", "sd_all", sd_all); add("r2", "p_before", p_before); add("r2", "earliest", earliest)
add("r2", "old_p_before", pnorm(65, mean = old_gang + 3, sd = old_sd)); add("r2", "old_earliest", qnorm(0.05, mean = old_gang, sd = old_sd))

# ---- R1／R3：保險情境 -----------------------------------------------------------
N <- num("ins", "N"); pi_ <- num("ins", "pi"); sens05 <- num("ins", "sens05"); sens08 <- num("ins", "sens08")
c_fn <- num("ins", "c_fn"); c_fp <- num("ins", "c_fp"); n_neg <- num("ins", "n_neg")
alpha <- num("ins", "alpha"); claim <- num("ins", "claim")
p_upper <- 1 - alpha^(1 / n_neg)
n_need  <- ceiling(log(alpha) / log(1 - claim))
add("r1", "p_upper", p_upper); add("r1", "n_need", n_need); add("r1", "n_need_raw", log(alpha) / log(1 - claim))
add("r1", "rule_of_three", 3 / n_neg); add("r1", "cp_upper_two_sided", 1 - 0.025^(1 / n_neg))
# 第二輪 R1（場二頁尾）：三個誤報率試算；1 到 2000 人一整排，which 挑第一個夠的
p_try <- c(0.002, 0.005, 0.01)
tries <- (1 - p_try)^n_neg
add("r1", "try_002", tries[1]); add("r1", "try_005", tries[2]); add("r1", "try_010", tries[3])
n_grid <- 1:2000
enough <- (1 - claim)^n_grid <= alpha
add("r1", "n_need_which", which(enough)[1])
pos_n <- N * pi_; neg_n <- N * (1 - pi_)
tp05 <- pos_n * sens05; tp08 <- pos_n * sens08; fn05 <- pos_n - tp05; fn08 <- pos_n - tp08
diff_fn <- (fn08 - fn05) * c_fn
max_fp  <- neg_n * p_upper * c_fp
fp_claim <- neg_n * claim
exact08 <- 271 / 300
r3 <- c(pos = pos_n, neg = neg_n, tp_05 = tp05, tp_08 = tp08, fn_05 = fn05, fn_08 = fn08, diff_fn = diff_fn,
        max_fp = max_fp, margin = diff_fn - max_fp, ppv_claim = tp05 / (tp05 + fp_claim),
        ppv_worst = tp05 / (tp05 + neg_n * p_upper), fp_claim = fp_claim, fp_worst = neg_n * p_upper,
        breakeven_fpr = diff_fn / (neg_n * c_fp), cost05_claim = fn05 * c_fn + fp_claim * c_fp,
        cost05_worst = fn05 * c_fn + neg_n * p_upper * c_fp,
        diff_fn_exact = (pos_n * (1 - exact08) - fn05) * c_fn,
        breakeven_exact = (pos_n * (1 - exact08) - fn05) * c_fn / (neg_n * c_fp),
        recal_097 = (0.97 / 0.03) * (pi_ / (1 - pi_)) / (1 + (0.97 / 0.03) * (pi_ / (1 - pi_))))
for (k in names(r3)) add("r3", k, r3[[k]])

# ---- 3. 子午線號 HMM ------------------------------------------------------------
nodes <- tab("node")$key
lanes <- setNames(tab("node")$v1, nodes)
E <- tab("edge")
stopifnot(length(nodes) == 39, nrow(E) == 61)
NB <- setNames(vector("list", 39), nodes)
for (i in seq_len(nrow(E))) { a <- E$v1[i]; b <- E$v2[i]; NB[[a]] <- c(NB[[a]], b); NB[[b]] <- c(NB[[b]], a) }
W_LANE <- setNames(tab("w_lane")$num, tab("w_lane")$key)
DET    <- setNames(tab("det_lane")$num, tab("det_lane")$key)
TM <- matrix(0, 39, 39, dimnames = list(nodes, nodes))
for (n in nodes) {
  w <- c(1, W_LANE[lanes[NB[[n]]]]); names(w) <- c(n, NB[[n]])
  TM[n, names(w)] <- w / sum(w)
}
point <- function(n) { v <- setNames(numeric(39), nodes); v[n] <- 1; v }
push <- function(b, k = 1) { for (i in seq_len(k)) b <- setNames(as.vector(b %*% TM), nodes); b }
visible <- function(cell) {
  nb <- NB[[cell]]
  c(cell, nb[lanes[nb] == lanes[cell] & substr(nb, 1, 1) == substr(cell, 1, 1)])
}
obs_neg <- function(b, cell) { v <- visible(cell); b[v] <- b[v] * 0.1; b / sum(b) }
obs_report <- function(b, cell, acc) {
  L <- setNames(numeric(39), nodes); L[cell] <- acc; L[NB[[cell]]] <- (1 - acc) / length(NB[[cell]])
  b <- b * L; b / sum(b)
}
CAMS <- lapply(setNames(tab("cam")$v1, tab("cam")$key), words)
ROUTES <- lapply(setNames(tab("route")$v1, tab("route")$key), words)
GT <- lapply(setNames(tab("gt_pos")$v1, tab("gt_pos")$key), words)
START <- setNames(tab("start")$v1, tab("start")$key)
PURS <- c("ring", "flat", "scarf", "glove")
RING_START <- c("7PM", "6PM", "5PM")             # EXIT_MARGIN 0 / 1 / 2
stopifnot(START[["ring"]] == RING_START[3])
gt_pos <- function(p, step, margin = 2) {
  if (p == "ring" && step <= 1) return(list(c("7PM", "7PM"), c("6PM", "7PM"), c("5PM", "6PM"))[[margin + 1]][step + 1])
  GT[[p]][min(step, 14) + 1]
}
apply_cam <- function(bs, cam, step, margin = 2) {
  cover <- CAMS[[cam]]
  for (p in PURS) {
    g <- gt_pos(p, step, margin)
    if (g %in% cover) bs[[p]] <- point(g) else { b <- bs[[p]]; b[cover] <- b[cover] * 0.05; bs[[p]] <- b / sum(b) }
  }
  bs
}
route_risk <- function(bs, route) {
  out <- c(); surv <- 1
  for (p in PURS) {
    b <- bs[[p]]
    for (c in route) { b <- push(b); b[c] <- b[c] * (1 - DET[[lanes[[c]]]]) }
    out[p] <- 1 - sum(b); surv <- surv * sum(b)
  }
  c(out, total = 1 - surv)
}
belief_p1 <- function(margin = 2) {
  st <- START; st["ring"] <- RING_START[margin + 1]
  bs <- list()
  for (p in PURS) {
    b <- obs_neg(push(point(st[[p]]), 2), "7PA")
    b <- obs_neg(push(b), "7PA")
    if (p == "ring") b <- if (margin == 2) obs_report(b, "6PM", 0.8) else obs_report(b, "7PM", 0.95)
    bs[[p]] <- b
  }
  bs
}
belief_p2 <- function(margin = 2) {
  bs <- lapply(belief_p1(margin), push)
  bs$glove <- obs_report(bs$glove, "6PA", 0.8)
  if (margin == 2) bs$ring <- obs_report(bs$ring, "7PM", 0.8)
  bs
}
belief_p3 <- function(margin = 2, casino_cam = FALSE, misdiag = FALSE) {
  bs <- lapply(belief_p2(margin), function(b) obs_neg(push(b), "6CA"))
  bs <- lapply(bs, function(b) obs_neg(push(b), "5CA"))
  bs$flat <- obs_report(bs$flat, "4CA", 0.8)
  if (casino_cam) bs <- apply_cam(bs, "casino", 4, margin)
  if (misdiag) bs <- lapply(bs, function(b) obs_neg(push(b), "5CA"))
  bs
}
belief_p4 <- function() {
  bs <- belief_p3()
  rt <- ROUTES[["P3_casino"]]
  for (k in seq_along(rt)) {
    bs <- lapply(bs, push)
    if (k == 1) bs$scarf <- obs_report(bs$scarf, "5PM", 0.95)
    bs <- lapply(bs, function(b) obs_neg(b, rt[k]))
  }
  bs
}
add_risk <- function(blk, opt, rk) for (p in names(rk)) add("ship", paste0(blk, ".", opt, ".", p), rk[[p]])

b1 <- belief_p1()
add_risk("P1", "staff", route_risk(b1, ROUTES$P1_staff)); add_risk("P1", "public", route_risk(b1, ROUTES$P1_public))
add("ship", "P1.ring_6PM", b1$ring[["6PM"]])
for (mg in c(1, 0)) {
  bm <- belief_p1(mg); blk <- paste0("P1_m", mg)
  add_risk(blk, "staff", route_risk(bm, ROUTES$P1_staff)); add_risk(blk, "public", route_risk(bm, ROUTES$P1_public))
  add("ship", paste0(blk, ".ring_7PM"), bm$ring[["7PM"]])
}
pre <- lapply(b1, push)
b2 <- belief_p2()
add_risk("P2", "down", route_risk(b2, ROUTES$P2_down)); add_risk("P2", "up", route_risk(b2, ROUTES$P2_up))
for (c in c("6PM", "6PA", "6PF", "5PM", "6CA")) add("ship", paste0("P2.glove_pre.", c), pre$glove[[c]])
add("ship", "P2.glove_6PA", b2$glove[["6PA"]]); add("ship", "P2.glove_6PM", b2$glove[["6PM"]])
add("ship", "P2.glove_6CA", b2$glove[["6CA"]]); add("ship", "P2.ring_7PM", b2$ring[["7PM"]])
b2m <- belief_p2(1)
add_risk("P2_m1", "down", route_risk(b2m, ROUTES$P2_down)); add_risk("P2_m1", "up", route_risk(b2m, ROUTES$P2_up))
b3 <- belief_p3(); b3c <- belief_p3(casino_cam = TRUE); b3w <- belief_p3(misdiag = TRUE)
add_risk("P3", "casino", route_risk(b3, ROUTES$P3_casino)); add_risk("P3", "alley", route_risk(b3, ROUTES$P3_alley))
add_risk("P3", "casino_cam", route_risk(b3c, ROUTES$P3_casino)); add_risk("P3", "alley_cam", route_risk(b3c, ROUTES$P3_alley))
add_risk("P3", "casino_misdiag", route_risk(b3w, ROUTES$P3_casino))
add("ship", "P3.flat_4CA", b3$flat[["4CA"]])
b4 <- belief_p4(); b4g <- apply_cam(b4, "gangway", 8)
for (k in c("supply", "gangway", "pilot")) {
  add_risk("P4", k, route_risk(b4, ROUTES[[paste0("P4_", k)]]))
  add_risk("P4_cam", k, route_risk(b4g, ROUTES[[paste0("P4_", k)]]))
}
add("ship", "T_6CA_stay", TM["6CA", "6CA"])
bfs <- function(src) {
  d <- setNames(rep(NA_real_, 39), nodes); d[src] <- 0; q <- src
  while (length(q)) { x <- q[1]; q <- q[-1]
    for (yy in NB[[x]]) if (is.na(d[[yy]])) { d[yy] <- d[[x]] + 1; q <- c(q, yy) } }
  d
}
dt <- bfs("5PA")
wc <- c(1, W_LANE[lanes[NB[["6CA"]]]] * ifelse(dt[NB[["6CA"]]] < dt[["6CA"]], 3, 1)); names(wc) <- c("6CA", NB[["6CA"]])
add("ship", "converge_6CA_5PA", wc[["5CA"]] / sum(wc))
nxt <- push(b2$glove)
add("ship", "ex1_next_6CA", nxt[["6CA"]]); add("ship", "ex1_risk_6CA", nxt[["6CA"]] * 0.9)
for (c in c("6PA", "6PM", "6CA")) add("ship", paste0("T_6PA.", c), TM["6PA", c])

# ---- R4：20 秒斷訊貝氏 ----------------------------------------------------------
labs  <- c("bulkhead", "jammer", "battery")
prior <- setNames(tab("drop_prior")$num, tab("drop_prior")$key)[labs]
lk <- tab("drop_lik")
lik <- function(f) setNames(lk$num[lk$v1 == f], lk$v2[lk$v1 == f])[labs]
ds <- tab("drop_set")
for (i in seq_len(nrow(ds))) {
  raw_post <- prior
  for (f in words(ds$v1[i])) raw_post <- raw_post * lik(f)
  post <- raw_post / sum(raw_post)
  for (l in labs) add("r4", paste0(ds$key[i], ".", l), post[[l]])
}

# ---- 4. 港區對數常態路段 ---------------------------------------------------------
M_rain <- num("harbor_par", "M_rain"); S_rain <- num("harbor_par", "S_rain")
sg <- tab("seg")
seg_m <- setNames(sg$num, sg$key)
seg_s <- setNames(tab("seg_sd")$num, tab("seg_sd")$key)
seg_z <- setNames(tab("seg_z")$num, tab("seg_z")$key)
for (k in sg$key) {
  mud <- log(seg_m[[k]]); sdd <- seg_s[[k]]
  mur <- log(seg_m[[k]] * M_rain); sdr <- seg_s[[k]] * S_rain
  fx <- round(exp(mur + seg_z[[k]] * sdr), 2)
  v <- c(dry_med = exp(mud), dry_lo = exp(mud - Z95 * sdd), dry_hi = exp(mud + Z95 * sdd),
         rain_med = exp(mur), rain_lo = exp(mur - Z95 * sdr), rain_hi = exp(mur + Z95 * sdr),
         fixed = fx, z_dry = (log(fx) - mud) / sdd, z_rain = (log(fx) - mur) / sdr)
  for (nm in names(v)) add("harbor", paste0(k, ".", nm), v[[nm]])
}

# ---- R5：開合橋前的 e3 -----------------------------------------------------------
m_dry <- seg_m[["e3"]]; s_dry <- seg_s[["e3"]]; t_limit <- 4.2
p_dry  <- plnorm(t_limit, meanlog = log(m_dry), sdlog = s_dry, lower.tail = FALSE)
p_rain <- plnorm(t_limit, meanlog = log(m_dry * M_rain), sdlog = s_dry * S_rain, lower.tail = FALSE)
add("r5", "p_dry", p_dry); add("r5", "p_rain", p_rain)
add("r5", "p_rain_lower", plnorm(t_limit, log(m_dry * M_rain), s_dry * S_rain))
add("r5", "z_e1a_dry", (log(4.2) - log(3.0)) / 0.12); add("r5", "z_e1a_rain", (log(4.2) - log(3.9)) / 0.18)
add("r5", "z_e2a_dry", (log(6.1) - log(4.0)) / 0.12); add("r5", "z_e2a_rain", (log(6.1) - log(5.2)) / 0.18)
add("r5", "p_two_above", 0.05 * 0.05)
add("r5", "dens_rain_42", dlnorm(4.2, log(3.9), 0.15)); add("r5", "dens_dry_42", dlnorm(4.2, log(3.0), 0.10))

# ---- 開合橋：固定格點 Simpson（與 Python 同節點） -------------------------------
D_MU <- num("harbor_par", "D_mu"); D_SD <- num("harbor_par", "D_sd"); D_MIN <- num("harbor_par", "D_min")
SN <- num("harbor_par", "simpson_n")
simpson <- function(f, a, b, n = SN) {
  h <- (b - a) / n
  i <- seq_len(n - 1)
  (f(a) + f(b) + sum(ifelse(i %% 2 == 1, 4, 2) * f(a + i * h))) * h / 3
}
bridge_calc <- function(dep, rain = TRUE) {
  mu <- if (rain) log(m_dry * M_rain) else log(m_dry)
  s  <- if (rain) s_dry * S_rain else s_dry
  t0 <- 30 - dep; t1 <- 30 + D_MIN - dep; u_hi <- mu + 12 * s
  a0 <- (D_MIN - D_MU) / D_SD
  ed <- D_MIN * pnorm(a0) + D_MU * (1 - pnorm(a0)) + D_SD * dnorm(a0)
  o_lo <- function(u) dnorm(u, mu, s)
  o_hi <- function(u) dnorm(u, mu, s) * pnorm(dep + exp(u) - 30, D_MU, D_SD, lower.tail = FALSE)
  w_lo <- function(u) dnorm(u, mu, s) * (ed - (dep + exp(u) - 30))
  w_hi <- function(u) { b <- (dep + exp(u) - 30 - D_MU) / D_SD
    dnorm(u, mu, s) * (-D_SD * b * pnorm(b, lower.tail = FALSE) + D_SD * dnorm(b)) }
  lo <- log(t0); mid <- log(t1)
  p_open <- simpson(o_lo, lo, mid) + simpson(o_hi, mid, u_hi)
  ew <- simpson(w_lo, lo, mid) + simpson(w_hi, mid, u_hi)
  c(p_after30 = plnorm(t0, mu, s, lower.tail = FALSE), p_open = p_open, e_wait = ew / p_open,
    p_scrape = plnorm(t0, mu, s) - plnorm(29.75 - dep, mu, s))
}
bd <- tab("bridge_dep")
for (i in seq_len(nrow(bd))) {
  v <- bridge_calc(bd$num[i], bd$v1[i] == "rain")
  for (nm in names(v)) add("bridge", paste0(bd$key[i], ".", nm), v[[nm]])
}

# ---- 追趕機率（對數常態差的常態近似） -------------------------------------------
race <- function(o_med, o_sd, a_med, a_sd) pnorm((log(o_med) - log(a_med)) / sqrt(o_sd^2 + a_sd^2))
sr <- function(k) seg_s[[k]] * S_rain
o5 <- 0.6 * 2.0 * M_rain; o6 <- 0.5 * 1.7 * M_rain; o3 <- 4.5 * M_rain
north <- race(o3, sr("e3d"), 6.0 * M_rain, 0.25)
add("race", "d5_bell", race(o5, sr("e6b"), 1.4 * M_rain, 0.35))
add("race", "d5_bell_cam", race(o5, sr("e6b"), 1.4 * M_rain, 0.12))
add("race", "d6_uphill", race(o6, sr("e7b"), 1.7 * M_rain, 0.35))
add("race", "d6_uphill_cam", race(o6, sr("e7b"), 1.7 * M_rain, 0.12))
add("race", "d3_detour_north", north)
add("race", "d3_detour_north_cam", race(o3, sr("e3d"), 6.0 * M_rain, 0.12))
add("race", "d3_detour_mixed", 0.4 * 0.85 + 0.6 * north)

# 雨天實測殘差（參考路線前 n 段，反變異數加權）
path <- c("e1a", "e2a", "e3", "e4", "e5a", "e6a", "e7b")
rs <- sapply(path, function(k) seg_z[[k]] * sr(k)); sds <- sapply(path, sr)
for (n in 4:7) {
  w <- 1 / sds[1:n]^2
  add("harbor", paste0("rbar", n), sum(rs[1:n] * w) / sum(w))
  add("harbor", paste0("se", n), 1 / sqrt(sum(w)))
}

# ---- 5. 寫出與比對 ----------------------------------------------------------------
r_df <- do.call(rbind, rows)
write.csv(r_df, r_csv, row.names = FALSE)

py_df <- read.csv(py_csv)
m <- merge(py_df, r_df, by = c("section", "key"), all = TRUE)
if (nrow(m) != nrow(py_df) || nrow(m) != nrow(r_df) || any(is.na(m$py_value)) || any(is.na(m$r_value))) {
  print(m[is.na(m$py_value) | is.na(m$r_value), ])
  stop("Row mismatch between Python and R check tables!")
}
m$abs_diff <- abs(m$py_value - m$r_value)
m$pass <- m$abs_diff < TOL
write.csv(m, cross_csv, row.names = FALSE)

max_diff <- max(m$abs_diff)
cat(sprintf("SP4 rows compared: %d | max_abs_diff: %.3e\n", nrow(m), max_diff))
cat(sprintf("Kestrel AUC %.6f | cliff %.3f -> %.3f | R1 %.6f n_need %d | R2 p %.4f | R3 %.1f vs %.2f\n",
            auc_mw(pos, neg), sc[gi], sc[gi + 1], p_upper, n_need, p_2205, diff_fn, max_fp))
cat(sprintf("HMM P1 %.3f/%.3f | P4 %.3f/%.3f/%.3f | R4 %.4f | R5 %.6f/%.4f | bridge rain %.3f\n",
            route_risk(b1, ROUTES$P1_staff)[["total"]], route_risk(b1, ROUTES$P1_public)[["total"]],
            route_risk(b4, ROUTES$P4_supply)[["total"]], route_risk(b4, ROUTES$P4_gangway)[["total"]],
            route_risk(b4, ROUTES$P4_pilot)[["total"]],
            m$r_value[m$section == "r4" & m$key == "default.bulkhead"], p_dry, p_rain,
            m$r_value[m$section == "bridge" & m$key == "rain_258.p_open"]))
if (!all(m$pass)) {
  print(m[!m$pass, ])
  quit(status = 1)
}
cat("ALL SP4 CHECKS PASSED (max_abs_diff < 1e-12)\n")
print(sessionInfo())
