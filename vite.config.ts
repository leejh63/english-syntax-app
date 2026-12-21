import { readFileSync } from 'node:fs'
import preact from '@preact/preset-vite'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }
// 기기에 열린 앱이 어느 커밋인지 설정 화면에서 확인할 수 있게 한다. GitHub Actions 밖에서 빌드하면 dev다.
const commit = process.env.GITHUB_SHA?.slice(0, 7) ?? 'dev'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    preact(),
    // 매니페스트의 start_url과 scope, 서비스 워커의 경로는 빌드할 때 넘긴 base를 따른다.
    VitePWA({
      // 새 버전은 받아 두기만 하고 사용자가 누를 때 바꾼다. 풀이 도중에 화면이 새로 고쳐지면 안 된다.
      registerType: 'prompt',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: '구문 분석',
        short_name: '구문 분석',
        description: '영어 문장의 성분 범위를 지정하고 채점받는 학습 앱',
        lang: 'ko',
        display: 'standalone',
        theme_color: '#ffffff',
        background_color: '#f1f3f6',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      // 앱 파일만 미리 캐시한다. 실행 중 캐시 규칙을 두지 않으므로 GitHub API 요청은 서비스 워커가 건드리지 않는다.
      workbox: { globPatterns: ['**/*.{js,css,html}'] },
    }),
  ],
  define: { __APP_VERSION__: JSON.stringify(`${pkg.version} (${commit})`) },
})
