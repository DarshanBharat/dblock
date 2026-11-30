import { defineConfig, type Plugin } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import tailwindcss from '@tailwindcss/vite'
import fs from 'node:fs'
import path from 'node:path'

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
}

function multiVersionDevPlugin(): Plugin {
  return {
    name: 'multi-version-dev-router',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const rawUrl = req.url || '/'
        const [pathname, query = ''] = rawUrl.split('?')
        const search = query ? `?${query}` : ''

        if (pathname === '/v1' || pathname === '/V1' || pathname.startsWith('/V1/')) {
          const rest = pathname.startsWith('/V1/') ? pathname.slice(3) : ''
          res.writeHead(302, { Location: `/v1/${rest}${search}` })
          res.end()
          return
        }

        if (pathname === '/V2' || pathname === '/v2' || pathname.startsWith('/v2/')) {
          const rest = pathname.startsWith('/v2/') ? pathname.slice(3) : ''
          res.writeHead(302, { Location: `/V2/${rest}${search}` })
          res.end()
          return
        }

        if (pathname.startsWith('/v1/')) {
          const v1Root = path.resolve(process.cwd(), 'dist/v1')
          const relPath = pathname.slice('/v1/'.length) || 'index.html'
          const safePath = path.normalize(relPath).replace(/^(\.\.(\/|\\|$))+/, '')
          let filePath = path.join(v1Root, safePath)

          if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
            filePath = path.join(v1Root, 'index.html')
          }

          if (!fs.existsSync(filePath)) {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
            res.end('v1 build not found at dist/v1. Run "npm run build:v1" first.')
            return
          }

          const ext = path.extname(filePath)
          res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' })
          fs.createReadStream(filePath).pipe(res)
          return
        }

        if (pathname === '/v3' || pathname === '/V3' || pathname.startsWith('/V3/')) {
          const rest = pathname.startsWith('/V3/') ? pathname.slice(3) : ''
          res.writeHead(302, { Location: `/v3/${rest}${search}` })
          res.end()
          return
        }

        if (pathname === '/downloads' || pathname === '/Downloads' || pathname.startsWith('/Downloads/')) {
          const rest = pathname.startsWith('/Downloads/') ? pathname.slice('/Downloads/'.length) : ''
          res.writeHead(302, { Location: `/downloads/${rest}${search}` })
          res.end()
          return
        }

        if (pathname.startsWith('/downloads/')) {
          const downloadsRoot = path.resolve(process.cwd(), 'dist/downloads')
          const relPath = pathname.slice('/downloads/'.length) || 'index.html'
          const safePath = path.normalize(relPath).replace(/^(\.\.(\/|\\|$))+/, '')
          let filePath = path.join(downloadsRoot, safePath)

          if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
            filePath = path.join(downloadsRoot, 'index.html')
          }

          if (!fs.existsSync(filePath)) {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
            res.end('Downloads page not found at dist/downloads. Run "npm run build:downloads" first.')
            return
          }

          const ext = path.extname(filePath)
          res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' })
          fs.createReadStream(filePath).pipe(res)
          return
        }

        if (pathname.startsWith('/v3/')) {
          const stripped = pathname.slice('/v3'.length) || '/'
          req.url = `${stripped}${search}`
        }

        if (pathname.startsWith('/V2/')) {
          const stripped = pathname.slice('/V2'.length) || '/'
          req.url = `${stripped}${search}`
        }

        next()
      })
    },
  }
}

function singleFileBuildPlugin(): Plugin {
  return {
    name: 'dblock-singlefile-inline',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const htmlKey = Object.keys(bundle).find((key) => key.endsWith('.html'))
      if (!htmlKey) return

      const htmlAsset = bundle[htmlKey]
      if (htmlAsset.type !== 'asset' || typeof htmlAsset.source !== 'string') return

      let html = htmlAsset.source
      const cssContents: string[] = []
      const jsContents: string[] = []

      for (const [fileName, item] of Object.entries(bundle)) {
        if (item.type === 'asset' && fileName.endsWith('.css')) {
          const css = typeof item.source === 'string' ? item.source : Buffer.from(item.source).toString('utf8')
          cssContents.push(css)
          delete bundle[fileName]
        } else if (item.type === 'chunk' && item.isEntry) {
          jsContents.push(item.code)
          delete bundle[fileName]
        }
      }

      // Remove external stylesheet, modulepreload, and entry script tags generated by Vite
      html = html.replace(/<link[^>]+rel=["'](?:stylesheet|modulepreload)["'][^>]*>\s*/gi, '')
      html = html.replace(/<script\b[^>]*\bsrc=["'][^"']+["'][^>]*><\/script>\s*/gi, '')

      if (cssContents.length > 0) {
        const safeCss = cssContents.join('\n').replace(/<\/style/gi, '<\\/style')
        html = html.replace('</head>', () => `    <style>\n${safeCss}\n    </style>\n  </head>`)
      }

      if (jsContents.length > 0) {
        const safeJs = jsContents.join('\n').replace(/<\/script/gi, '<\\/script')
        html = html.replace('</body>', () => `    <script>\n${safeJs}\n    </script>\n  </body>`)
      }

      htmlAsset.source = html
    },
  }
}

const isSingleFile = process.env.VITE_SINGLEFILE === 'true'

// https://vite.dev/config/
export default defineConfig({
  base: './',
  publicDir: isSingleFile ? false : 'public',
  plugins: [
    multiVersionDevPlugin(),
    tailwindcss(),
    svelte(),
    ...(isSingleFile ? [singleFileBuildPlugin()] : []),
  ],
  ...(isSingleFile
    ? {
        build: {
          assetsInlineLimit: 100_000_000,
          cssCodeSplit: false,
          modulePreload: false,
          rollupOptions: {
            output: {
              inlineDynamicImports: true,
              format: 'iife',
              name: 'DBLockApp',
            },
          },
        },
      }
    : {}),
})
