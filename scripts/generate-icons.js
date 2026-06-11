import path from 'node:path';
import { fileURLToPath } from 'node:url';
import iconGen from 'icon-gen';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function main() {
  const resourcesDir = path.resolve(__dirname, '../build/resources');
  const sourcePng = path.join(resourcesDir, 'icon.png');

  console.log('Generating icon assets from', sourcePng);

  try {
    await iconGen(sourcePng, resourcesDir, {
      report: true,
      ico: {
        name: 'icon',
        sizes: [16, 24, 32, 48, 64, 128, 256]
      },
      icns: {
        name: 'icon',
        sizes: [16, 32, 64, 128, 256, 512]
      }
    });
    console.log('Icon assets generated in', resourcesDir);
  } catch (error) {
    console.error('Failed to generate icons', error);
    process.exitCode = 1;
  }
}

await main();
