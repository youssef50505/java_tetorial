$ErrorActionPreference = "Stop"
$dir = "c:\Users\NTG SCHOOL1\.gemini\antigravity\scratch\java-guide"

$part1 = [System.IO.File]::ReadAllText("$dir\sections_part1.html", [System.Text.Encoding]::UTF8)
$part2 = [System.IO.File]::ReadAllText("$dir\sections_part2.html", [System.Text.Encoding]::UTF8)
$html = [System.IO.File]::ReadAllText("$dir\index.html", [System.Text.Encoding]::UTF8)

$sections = $part1 + "`n`n" + $part2
$html = $html.Replace("<!-- PLACEHOLDER: Sections will be appended -->", $sections)

$cutMarker = "        </main>"
$cutIdx = $html.IndexOf($cutMarker)
if ($cutIdx -gt 0) {
    $html = $html.Substring(0, $cutIdx)
}

$footer = @'

        </main>
    </div>

    <footer>
        <p>☕ Java Comprehensive Reference Guide</p>
        <p>المرجع الشامل لتعلم الجافا - تصميم وتطوير احترافي</p>
        <p>© 2026 جميع الحقوق محفوظة</p>
        <div class="footer-links"><a href="#intro">العودة للبداية</a><a href="https://docs.oracle.com/javase/tutorial/">Oracle Docs</a></div>
    </footer>
</div>

<div class="kbd-hint"><span>⌨️</span><span><kbd>↑</kbd><kbd>↓</kbd> تنقل</span><span><kbd>Ctrl+K</kbd> بحث</span></div>

<script src="script.js"></script>
</body>
</html>
'@

$html = $html + $footer

[System.IO.File]::WriteAllText("$dir\index.html", $html, [System.Text.Encoding]::UTF8)
Write-Host "SUCCESS: index.html assembled!"
