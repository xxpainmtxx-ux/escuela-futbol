import { defineConfig } from 'vite'

const repositoryName = process.env.GITHUB_REPOSITORY?.split('/')[1]
const isUserOrOrganizationSite = repositoryName?.toLowerCase().endsWith('.github.io') ?? false
const defaultBase = process.env.GITHUB_ACTIONS === 'true'
  && repositoryName
  && !isUserOrOrganizationSite
  ? `/${repositoryName}/`
  : '/'

export default defineConfig({
  base: process.env.VITE_BASE_PATH || defaultBase,
  build: {
    rollupOptions: {
      input: {
        admin: 'index.html',
        publicAttendance: 'public-attendance.html',
      },
    },
  },
})
