const fs = require('fs-extra');
const path = require('path');
const Terser = require('terser');
const CleanCSS = require('clean-css');

const srcDir = __dirname;
const distDir = path.join(__dirname, 'dist');

async function build() {
    console.log('[Build] Starting DevSecOps production build...');

    // 1. Clean and create dist directory
    if (fs.existsSync(distDir)) {
        fs.removeSync(distDir);
    }
    fs.mkdirSync(distDir);

    // 2. Copy necessary files
    const foldersToCopy = ['assets', 'content', 'popup'];
    for (const folder of foldersToCopy) {
        fs.copySync(path.join(srcDir, folder), path.join(distDir, folder));
    }
    fs.copySync(path.join(srcDir, 'manifest.json'), path.join(distDir, 'manifest.json'));

    // 3. Process JS and CSS files
    async function processDirectory(dir) {
        const files = fs.readdirSync(dir);

        for (const file of files) {
            const fullPath = path.join(dir, file);
            const stat = fs.statSync(fullPath);

            if (stat.isDirectory()) {
                await processDirectory(fullPath);
            } else if (file.endsWith('.js')) {
                const code = fs.readFileSync(fullPath, 'utf8');
                const minified = await Terser.minify(code, {
                    compress: {
                        drop_console: false // Keep extension diagnostics available on live YouTube pages.
                    },
                    format: {
                        comments: false // Security: remove comments
                    },
                    sourceMap: false // Security: prevent reverse engineering
                });

                if (minified.error) {
                    console.error(`[Build] Error minifying ${file}:`, minified.error);
                } else {
                    fs.writeFileSync(fullPath, minified.code, 'utf8');
                    console.log(`[Build] Minified JS: ${file}`);
                }
            } else if (file.endsWith('.css')) {
                const code = fs.readFileSync(fullPath, 'utf8');
                const minified = new CleanCSS({}).minify(code);

                if (minified.errors.length > 0) {
                    console.error(`[Build] Error minifying ${file}:`, minified.errors);
                } else {
                    fs.writeFileSync(fullPath, minified.styles, 'utf8');
                    console.log(`[Build] Minified CSS: ${file}`);
                }
            }
        }
    }

    await processDirectory(distDir);

    console.log('[Build] Complete. Production-ready extension is in /dist');
}

build().catch(console.error);
