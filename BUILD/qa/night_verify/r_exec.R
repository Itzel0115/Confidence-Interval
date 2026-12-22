# 讀 programs.txt（每支程式：@@@ID / @@@PRE 編號 / @@@CODE），在全新環境用真的 R 跑，印出主控台輸出與跑完後的變數。
# 用法：Rscript --vanilla r_exec.R <programs.txt> <pre 資料夾> <輸出檔>
a <- commandArgs(TRUE)
options(width = 58, warn = 1, stringsAsFactors = FALSE)
L <- readLines(a[1], encoding = "UTF-8")
idx <- grep("^@@@ID ", L)
con <- file(a[3], open = "w", encoding = "UTF-8")
esc <- function(x) gsub("\n", "\\n", gsub("\\", "\\\\", x, fixed = TRUE), fixed = TRUE)
num <- function(x) ifelse(is.nan(x), "NaN", ifelse(is.na(x), "NA", ifelse(is.infinite(x), ifelse(x > 0, "Infinity", "-Infinity"), sprintf("%.17g", x))))
flat <- function(v) {
  if (inherits(v, "lm")) { s <- summary(v); return(list("num", num(c(unname(coef(v)), s$r.squared, s$sigma)), NULL)) }
  if (inherits(v, "htest")) return(list("num", num(c(unname(v$statistic), v$p.value)), NULL))
  if (is.data.frame(v)) { k <- v[vapply(v, function(z) is.numeric(z) || is.logical(z), TRUE)]; return(list("num", num(as.numeric(unlist(k))), NULL)) }
  if (is.factor(v)) return(list("chr", as.character(v), NULL))
  if (is.numeric(v) || is.logical(v)) return(list("num", num(as.numeric(v)), if (is.null(dim(v)) || length(dim(v)) == 1) names(v)))
  if (is.character(v)) return(list("chr", v, names(v)))
  list("other", character(0), NULL)
}
pres <- new.env()
getpre <- function(k) {
  if (is.null(pres[[k]])) {
    e <- new.env(parent = globalenv()); pdf(NULL)
    invisible(capture.output(for (x in parse(file.path(a[2], paste0(k, ".R")), encoding = "UTF-8")) eval(x, e)))
    graphics.off(); pres[[k]] <- as.list(e, all.names = TRUE)
  }
  pres[[k]]
}
for (i in seq_along(idx)) {
  end <- if (i < length(idx)) idx[i + 1] - 1 else length(L)
  id <- sub("^@@@ID ", "", L[idx[i]]); pre <- sub("^@@@PRE ", "", L[idx[i] + 1])
  code <- L[seq(idx[i] + 3, end)]
  e <- list2env(getpre(pre), new.env(parent = globalenv()))
  err <- NULL; pdf(NULL)
  out <- capture.output({
    r <- tryCatch({
      for (x in parse(text = code, encoding = "UTF-8")) { y <- withVisible(eval(x, e)); if (y$visible) print(y$value) }
      NULL
    }, error = function(z) conditionMessage(z))
  })
  err <- r; graphics.off()
  writeLines(paste0("ID\t", id), con)
  if (!is.null(err)) writeLines(paste0("ERR\t", esc(err)), con)
  if (length(out)) writeLines(paste0("OUT\t", out), con)
  for (n in sort(ls(e, all.names = TRUE))) {
    f <- flat(get(n, e))
    writeLines(paste0("VAR\t", n, "\t", f[[1]], "\t", paste(esc(f[[2]]), collapse = "\x1f"), "\t", if (is.null(f[[3]])) "" else paste(esc(f[[3]]), collapse = "\x1f")), con)
  }
}
close(con)
