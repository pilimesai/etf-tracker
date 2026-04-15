# 一鍵推送到 GitHub
$timestamp = Get-Date -Format "yyyy-MM-dd HH:mm"

# 讓使用者輸入說明（可直接按 Enter 跳過，使用時間戳）
$msg = Read-Host "📝 請輸入修改說明 (按 Enter 使用時間戳)"
if ([string]::IsNullOrWhiteSpace($msg)) {
    $msg = "Update $timestamp"
}

Write-Host ""
Write-Host "🔄 正在推送到 GitHub..." -ForegroundColor Cyan

git add .
git commit -m $msg
git push origin main

Write-Host ""
Write-Host "✅ 推送完成！" -ForegroundColor Green
Write-Host "🔗 https://github.com/pilimesai/etf-tracker" -ForegroundColor Yellow
