// This script sets up HTTPS for the application using the ASP.NET Core HTTPS certificate
const fs = require('fs');
const spawn = require('child_process').spawn;
const path = require('path');

const baseFolder =
  process.env.APPDATA !== undefined && process.env.APPDATA !== ''
    ? `${process.env.APPDATA}/ASP.NET/https`
    : `${process.env.HOME}/.aspnet/https`;

const certificateArg = process.argv.map(arg => arg.match(/--name=(?<value>.+)/i)).filter(Boolean)[0];
const certificateName = certificateArg ? certificateArg.groups.value : process.env.npm_package_name;

if (!certificateName) {
  console.error('Invalid certificate name. Run this script in the context of an npm/yarn script or pass --name=<<app>> explicitly.')
  process.exit(-1);
}

const certFilePath = path.join(baseFolder, `${certificateName}.pem`);
const keyFilePath = path.join(baseFolder, `${certificateName}.key`);

if (!fs.existsSync(baseFolder)) {
    fs.mkdirSync(baseFolder, { recursive: true });
}

// The dev server reads the certificate from a fixed, workspace-relative path
// (see the host's `serve-original:ssl` configuration), so copy it into .certs/.
const localFolder = path.join(__dirname, '.certs');
function copyToWorkspace() {
  fs.mkdirSync(localFolder, { recursive: true });
  fs.copyFileSync(certFilePath, path.join(localFolder, 'dev.pem'));
  fs.copyFileSync(keyFilePath, path.join(localFolder, 'dev.key'));
}

if (!fs.existsSync(certFilePath) || !fs.existsSync(keyFilePath)) {
  spawn('dotnet', [
    'dev-certs',
    'https',
    '--export-path',
    certFilePath,
    '--format',
    'Pem',
    '--no-password',
  ], { stdio: 'inherit', })
  .on('exit', (code) => {
    if (code === 0) {
      copyToWorkspace();
    }
    process.exit(code);
  });
} else {
  copyToWorkspace();
}
