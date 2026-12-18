// Gives the host's dev server (the `serve-original:ssl` configuration) the ASP.NET Core HTTPS
// development certificate, as .certs/dev.pem + .certs/dev.key (git-ignored). Runs before every
// `npm start`.
//
// It exports on every run rather than once, because the dev certificate is renewed every year:
// a copy kept from an earlier run would be expired, and the browser would reject it. The export
// creates the certificate if there's none yet; trust it once with `dotnet dev-certs https --trust`.
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const certFolder = path.join(__dirname, '.certs');
const certFile = path.join(certFolder, 'dev.pem');
fs.mkdirSync(certFolder, { recursive: true });

function devCerts(args) {
  return spawnSync('dotnet', ['dev-certs', 'https', ...args], { encoding: 'utf8' });
}

// Writes dev.pem and, alongside it, the unencrypted private key as dev.key.
const exported = devCerts(['--export-path', certFile, '--format', 'Pem', '--no-password']);
if (exported.status !== 0) {
  process.stderr.write(exported.stdout + exported.stderr);
  console.error('Could not export the ASP.NET Core HTTPS development certificate (is the .NET SDK installed?).');
  process.exit(exported.status ?? 1);
}

if (devCerts(['--check', '--trust']).status !== 0) {
  console.warn(
    'The ASP.NET Core HTTPS development certificate is not trusted, so the browser will reject ' +
      'https://localhost:50700. Trust it once with: dotnet dev-certs https --trust',
  );
}
