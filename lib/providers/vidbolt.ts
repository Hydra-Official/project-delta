export function vidBolt(path: string) {
  const base = process.env.VIDBOLT_BASE_URL || 'https://vidbolt.xyz'
  return base === 'off' ? undefined : base.replace(/\/$/, '') + '/' + path
}
