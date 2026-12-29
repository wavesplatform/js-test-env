const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const { createRequire } = require('node:module');
const path = require('node:path');
const test = require('node:test');
const ts = require('typescript');

test('the npm archive supports current and legacy entry points', t => {
    // Keep the unpacked consumer below the project so it can use the installed dependencies.
    const dir = fs.mkdtempSync(path.join(__dirname, 'consumer-'));
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
    const archive = execFileSync('npm', ['pack', '--silent', '--pack-destination', dir],
        { encoding: 'utf8' }).trim();
    const name = '@waves/js-test-env';
    const root = path.join(dir, 'node_modules', name);
    fs.mkdirSync(root, { recursive: true });
    execFileSync('tar', ['-xzf', path.join(dir, archive), '--strip-components=1', '-C', root]);
    fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'consumer' }));
    const load = createRequire(path.join(dir, 'consumer.js'));
    assert.equal(load.resolve(name), load.resolve(name + '/dist/index'));
    assert.equal(load.resolve(name + '/augment'), load.resolve(name + '/dist/augment'));
    assert.equal(load.resolve(name + '/index.d.ts'), path.join(root, 'dist/index.d.ts'));
    assert.equal(fs.readFileSync(path.join(root, 'index.d.ts'), 'utf8'),
        fs.readFileSync(load.resolve(name + '/index.d.ts'), 'utf8'));

    for (const moduleResolution of [ts.ModuleResolutionKind.Node10, ts.ModuleResolutionKind.Node16]) {
        const { resolvedModule } = ts.resolveModuleName(name + '/augment', path.join(dir, 'consumer.ts'),
            { moduleResolution }, ts.sys);
        assert.ok(resolvedModule?.resolvedFileName.endsWith('augment.d.ts'));
    }

    const augment = load(name + '/augment').default;
    assert.equal(load(path.join(root, 'augment.js')).default, augment);
    const context = { env: {} };
    augment(context);
    assert.equal(context.compile('true'), 'AwZd0cYf');
    assert.throws(() => context.compile('invalid syntax ...'));
});
