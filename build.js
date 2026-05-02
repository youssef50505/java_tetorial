const fs = require('fs');
const dir = process.cwd();

const html = fs.readFileSync(`${dir}/index.html`, 'utf8');
const part1 = fs.readFileSync(`${dir}/sections_part1.html`, 'utf8');
const part2 = fs.readFileSync(`${dir}/sections_part2.html`, 'utf8');

const sections = part1 + '\n\n' + part2;
let result = html.replace('<!-- PLACEHOLDER: Sections will be appended -->', sections);

// Replace everything from </main> onwards with proper footer
const cutMarker = '        </main>';
const cutIdx = result.indexOf(cutMarker);
if (cutIdx > 0) {
    result = result.substring(0, cutIdx);
}

const footer = `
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
</html>`;

result += footer;
fs.writeFileSync(`${dir}/index.html`, result, 'utf8');
console.log('SUCCESS: index.html assembled with proper UTF-8!');
