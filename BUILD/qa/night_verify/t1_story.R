# 工作 1 補充：台詞、結算與題目說明裡寫死的數字，用真的 R 從 repo 的 CSV／JSON 對應值重算。
# 用法：Rscript --vanilla t1_story.R <repo>/BUILD/stats_r
d <- commandArgs(TRUE)[1]; rd <- function(f) read.csv(file.path(d, f), fileEncoding = "UTF-8")
say <- function(id, want, got) cat(id, "|", want, "|", paste(format(got, digits = 6), collapse = " / "), "\n")
up <- function(p, lr) { o <- p / (1 - p) * lr; o / (1 + o) }
# 第一章
f <- function(lrs, p = .25) Reduce(up, lrs, accumulate = TRUE, p)
say("CH1_072 R 路線最後", "兩成七", tail(f(c(10/3, 4/7, 4/7)), 1)); say("CH1_072b S 路線最後", "一成三", tail(f(c(15/11, 4/7, 4/7)), 1))
say("出站 exit_R / exit_S", "0.526 / 0.3125", c(up(.25, 10/3), up(.25, 15/11)))
say("E1 起點 帽子:綠圍巾:灰風衣", "20/20/60%", c(.5*c(0,0,1)+0, NA)); w <- c(2/3, 2/3, 2) / 3; say("  LR 0.667/0.667/2 正規化", ".2 .2 .6", w / sum(w))
t <- rd("tram_log.csv"); say("誤點 >2 分", "兩次、近 98%", c(sum(t$delay_min > 2), sum(t$delay_min >= 2), 1 - mean(t$delay_min > 2))); say("最慢一天", "?", max(t$delay_min))
# 第二章
w <- rd("travel_weeks.csv"); o <- rd("oscar_log.csv")
say("CH2_K037 每週平均", "3500", c(mean(w$travelers), sd(w$travelers))); say("名單長度 mean, CI", "13.5; 12.2-14.8", c(mean(w$list_size), t.test(w$list_size)$conf.int))
say("命中率", ".83/.58/.50", tapply(o$verified, factor(o$read_type, c("說謊", "緊張", "直覺")), mean)); say("次數", "18/12/10=40", c(table(factor(o$read_type, c("說謊", "緊張", "直覺"))), nrow(o)))
say("CH2_C003 事前 10/20/30/50% ×4", "31/50/63/80", 100 * up(c(.1, .2, .3, .5), 4))
# 第三章
net <- function(k, t) if (k == "U") floor(10 * (t - 1) / (9 - t)) * 10 else floor(10 * (9 - t) / (t - 1)) * 10
best <- sapply(2:8, function(t) { n <- rep(4, 9); n[t] <- 3; p <- n / 35; u <- sum(p[1:9 > t]); dn <- sum(p[1:9 < t]); ti <- p[t]
  c(up = u * net("U", t) - dn * 100 - 50 * ti, down = dn * net("D", t) - u * 100 - 50 * ti, tie = 1100 * ti - 100) }); colnames(best) <- paste0("潮", 2:8)
print(round(best, 2)); say("CH3_018 押一百平均輸", "4.3", c(min(best), max(best)))
# 第四章
k <- rd("kestrel_val600.csv"); s <- sort(k$kestrel_score, TRUE)
say("斷崖 279/280 列", "0.613/0.136", s[279:280]); say("0.2-0.6 人數", "0", sum(s >= .2 & s < .6)); say("抓到(0.5)/(0.8)", "279/271", c(sum(k$label == 1 & k$kestrel_score >= .5), sum(k$label == 1 & k$kestrel_score >= .8)))
r <- rank(k$kestrel_score); auc <- (sum(r[k$label == 1]) - 300 * 301 / 2) / 9e4; say("AUC", "0.973", auc)
say("1-0.05^(1/300), n, 300人都沒誤報", ".994%,1497", c(1 - .05^(1/300), which(.998^(1:2000) <= .05)[1], .998^300, .995^300, .99^300))
say("CH4_107_RAIN2 四段都慢", "1/16", .5^4); say("晴天殘差 z（題目說『快三個標準差』）", "2.80/3.52", c(2.803935305177, 3.516620083828))
say("R5 晴/雨", ".04% / 31.1%", c(plnorm(4.2, log(3), .1, FALSE), plnorm(4.2, log(3.9), .15, FALSE)))
# 第五章
v <- rd("sp5_val600.csv"); g <- rd("sp5_region_gv7.csv")
say("港區 119/113/39", "ppv .345", c(nrow(g), sum(g$kestrel_score >= .8), sum(g$gt_kind == "officer"), sum(g$gt_kind == "officer" & g$kestrel_score >= .8), mean(g$gt_kind[g$kestrel_score >= .8] == "officer")))
print(with(v[v$label == 1, ], table(label_src, gv7_n > 0)))
m <- v[v$kestrel_score >= .01 & v$kestrel_score <= .99, ]; m$y <- qlogis(m$kestrel_score)
fit <- lm(y ~ I(gv7_n == 1) + I(gv7_n == 2) + I(gv7_n >= 3) + trips_12m + oneway_ratio + pay_corp + lead_days + refund_rate + loyalty, m)
e <- abs(plogis(fitted(fit)) - m$kestrel_score); say("複製品誤差（題目說不到千分之一）平均/最大", "<0.001", c(mean(e), max(e), nrow(m)))
say("CH5_057 三筆都進 / 0.9^3", "七成", .9^3); say("克羅爾 1、2、3 筆", ".32/.61/.84", NA)
