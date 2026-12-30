// Đóng gói tiện ích .mcpb (tệp zip) để Claude Desktop cài bằng một cú bấm
const fs = require('fs');
const path = require('path');

const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc32 = (b) => { let c = -1; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };

function zip(files) {
  const body = [];
  const dir = [];
  let at = 0;
  for (const [name, data] of files) {
    const n = Buffer.from(name);
    const head = Buffer.alloc(26);
    head.writeUInt16LE(20, 0);
    head.writeUInt16LE(0x0800, 2);
    head.writeUInt16LE(0x21, 8);
    head.writeUInt32LE(crc32(data), 10);
    head.writeUInt32LE(data.length, 14);
    head.writeUInt32LE(data.length, 18);
    head.writeUInt16LE(n.length, 22);
    const tail = Buffer.alloc(14);
    tail.writeUInt32LE(at, 10);
    body.push(Buffer.from('PK\x03\x04', 'latin1'), head, n, data);
    dir.push(Buffer.from('PK\x01\x02\x14\x00', 'latin1'), head, tail.subarray(0, 14), n);
    at += 30 + n.length + data.length;
  }
  const cd = Buffer.concat(dir);
  const end = Buffer.alloc(22);
  end.write('PK\x05\x06', 0, 'latin1');
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cd.length, 12);
  end.writeUInt32LE(at, 16);
  return Buffer.concat([...body, cd, end]);
}

function buildManifest(bridgeDir, version) {
  return {
    manifest_version: '0.3',
    name: 'capcap-studio',
    display_name: 'CapCap',
    version,
    description: 'Để Claude dựng video trực tiếp trong CapCap đang mở trên máy.',
    author: { name: 'CapCap Studio' },
    icon: 'icon.png',
    server: {
      type: 'node',
      entry_point: 'server/index.js',
      mcp_config: { command: 'node', args: ['${__dirname}/server/index.js'], env: { CAPCAP_BRIDGE_DIR: bridgeDir, CAPCAP_VERSION: version } }
    },
    tools: [
      { name: 'capcap_state', description: 'Xem dự án đang mở' },
      { name: 'capcap_edit', description: 'Chỉnh dòng thời gian' },
      { name: 'capcap_snapshot', description: 'Chụp khung hình xem trước' },
      { name: 'capcap_review', description: 'Xem lại bản dựng trước khi xuất' },
      { name: 'capcap_search', description: 'Tìm nhạc, âm thanh, nhãn dán, phông, motion' },
      { name: 'capcap_catalog', description: 'Tìm chuyển tiếp, hiệu ứng, bộ lọc' },
      { name: 'capcap_extras', description: 'Tra cảnh mẫu, phong cách, dạng video, công cụ' },
      { name: 'capcap_scene_look', description: 'Xem thử cảnh chuyển động' },
      { name: 'capcap_result', description: 'Lấy kết quả lệnh chạy lâu' }
    ],
    compatibility: { platforms: ['win32', 'darwin', 'linux'] },
    license: 'MIT'
  };
}

function buildMcpb(outFile, bridgeDir, version) {
  fs.writeFileSync(outFile, zip([
    ['manifest.json', Buffer.from(JSON.stringify(buildManifest(bridgeDir, version), null, 2))],
    ['server/index.js', fs.readFileSync(path.join(__dirname, 'server.js'))],
    ['server/actions.js', fs.readFileSync(path.join(__dirname, 'actions.js'))],
    ['icon.png', fs.readFileSync(path.join(__dirname, '..', '..', 'assets', 'capcap.png'))]
  ]));
  return outFile;
}

module.exports = { buildMcpb, buildManifest };
