const fs = require('fs');

const input = JSON.parse(fs.readFileSync(0, 'utf8'));

if (input.tool_name === 'Bash') {
  const command = (input.tool_input && input.tool_input.command) || '';
  const segments = command.split(/&&|\|\||;|\|/);

  const isBulkAdd = segments.some((segment) => {
    const s = segment.trim();
    if (!/\bgit\s+add\b/.test(s)) return false;
    return (
      /\bgit\s+add\b.*\s(-A|--all)\b/.test(s) ||
      /^git\s+add\s+-A$/.test(s) ||
      /\bgit\s+add\s+\.(\s|$)/.test(s)
    );
  });

  if (isBulkAdd) {
    console.error(
      'Blocked: "git add -A", "git add --all" and "git add ." are not allowed in this repository. ' +
      'Add the files of the change explicitly (git add <file1> <file2> ...) ' +
      'so that unrelated changes in the working tree are never committed. ' +
      'See .claude/skills/_shared/pr-conventions.md.'
    );
    process.exit(2);
  }
}

process.exit(0);
