<#
.SYNOPSIS
  One-shot MQTT publish helper to verify Node-RED receives real broker messages.

.DESCRIPTION
  This is a CONNECTION TEST tool only. Your dashboard must use ESP32 live data
  for the practical demonstration — do not rely on this script as the project data source.

  Requires mosquitto_pub on PATH (installed with Mosquitto).
#>

param(
    [string]$Broker = "127.0.0.1",
    [int]$Port = 1883,
    [double]$Temperature = 28.5,
    [double]$Humidity = 65.0,
    [string]$Status = "NORMAL"
)

$payload = @{
    device      = "ESP32"
    temperature = $Temperature
    humidity    = $Humidity
    wifi        = "connected"
    mqtt        = "connected"
    status      = $Status
} | ConvertTo-Json -Compress

Write-Host "Publishing to ${Broker}:${Port} topic rpcollege/esp32/data"
Write-Host $payload

# No username / password flags
mosquitto_pub -h $Broker -p $Port -t "rpcollege/esp32/data" -m $payload
mosquitto_pub -h $Broker -p $Port -t "rpcollege/esp32/temperature" -m "$Temperature"
mosquitto_pub -h $Broker -p $Port -t "rpcollege/esp32/humidity" -m "$Humidity"
mosquitto_pub -h $Broker -p $Port -t "rpcollege/esp32/status" -m $payload

Write-Host "Done. Check Node-RED Debug panel and the dashboard."
