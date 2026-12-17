const fs = require("fs");
const path = require("path");

const icon = fs
  .readFileSync(path.join(__dirname, "..", "dashboard", "icons", "apple-touch-icon.png"))
  .toString("base64")
  .replace(/(.{64})/g, "$1\n");

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>PayloadContent</key>
  <array>
    <dict>
      <key>FullScreen</key>
      <true/>
      <key>IsRemovable</key>
      <true/>
      <key>Label</key>
      <string>DHT11 Monitor</string>
      <key>PayloadDescription</key>
      <string>Live temperature and humidity</string>
      <key>PayloadDisplayName</key>
      <string>DHT11 Monitor</string>
      <key>PayloadIdentifier</key>
      <string>com.rpcollege.dht11.webclip</string>
      <key>PayloadOrganization</key>
      <string>RP College</string>
      <key>PayloadType</key>
      <string>com.apple.webClip.managed</string>
      <key>PayloadUUID</key>
      <string>9D3F7B12-6C4E-4A90-B852-1C0D4E6F8A21</string>
      <key>PayloadVersion</key>
      <integer>1</integer>
      <key>Precomposed</key>
      <true/>
      <key>URL</key>
      <string>https://iot-environmental-monitoring-system.vercel.app/</string>
      <key>Icon</key>
      <data>${icon}</data>
    </dict>
  </array>
  <key>PayloadDescription</key>
  <string>Installs DHT11 Monitor on the iPhone Home Screen.</string>
  <key>PayloadDisplayName</key>
  <string>DHT11 Monitor</string>
  <key>PayloadIdentifier</key>
  <string>com.rpcollege.dht11.profile</string>
  <key>PayloadOrganization</key>
  <string>RP College</string>
  <key>PayloadRemovalDisallowed</key>
  <false/>
  <key>PayloadType</key>
  <string>Configuration</string>
  <key>PayloadUUID</key>
  <string>7C1E5A20-4B6D-4E8A-9F31-0A2B6C8D1E40</string>
  <key>PayloadVersion</key>
  <integer>1</integer>
</dict>
</plist>
`;

const out = path.join(__dirname, "..", "dashboard", "DHT11-Monitor.mobileconfig");
fs.writeFileSync(out, xml);
console.log("wrote", out, Buffer.byteLength(xml));
