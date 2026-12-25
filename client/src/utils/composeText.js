/**
 * Finds a compose file that describes the project. One without links often only
 * starts a database for development, so we ignore it.
 */
export function findComposeFile(files) {
  return files
    .filter(({ name, text }) => /^(docker-)?compose\.ya?ml$/.test(name) && /^\s*depends_on:/m.test(text))
    .sort((a, b) => a.folder.length - b.folder.length)[0];
}

/**
 * Writes detected services as compose text, so the user can correct them and the
 * normal import can check and save them. The reasons become comments.
 */
export function toComposeText({ services, dependencies }) {
  const lines = ['services:'];
  for (const { name, why } of services) {
    lines.push(`  ${name}:${why ? ` # ${why}` : ''}`);

    const links = dependencies.filter((link) => link.source === name);
    if (links.length > 0) lines.push('    depends_on:');
    for (const link of links) {
      lines.push(`      ${link.target}:${link.why ? ` # ${link.why}` : ''}`);
      lines.push(`        required: ${link.type === 'hard'}`);
    }
  }
  return `${lines.join('\n')}\n`;
}
