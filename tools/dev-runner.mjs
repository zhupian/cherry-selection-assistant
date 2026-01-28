export function resolveNpmScriptCommand(platform, scriptName) {
  if (platform === 'win32') {
    return {
      command: 'cmd.exe',
      args: ['/c', 'npm', 'run', scriptName]
    };
  }

  return {
    command: 'npm',
    args: ['run', scriptName]
  };
}
