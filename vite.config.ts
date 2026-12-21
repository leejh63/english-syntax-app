import { readFileSync } from 'node:fs'
import preact from '@preact/preset-vite'
import { defineConfig } from 'vite'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }
// 기기에 열린 앱이 어느 커밋인지 설정 화면에서 확인할 수 있게 한다. GitHub Actions 밖에서 빌드하면 dev다.
const commit = process.env.GITHUB_SHA?.slice(0, 7) ?? 'dev'

// https://vite.dev/config/
export default defineConfig({
  plugins: [preact()],
  define: { __APP_VERSION__: JSON.stringify(`${pkg.version} (${commit})`) },
})
