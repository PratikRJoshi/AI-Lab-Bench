import AppKit
import Foundation

// A palette illustration from exported preview values, not an HTML screenshot.
let arguments = CommandLine.arguments
guard arguments.count == 3 else { fatalError("Usage: swift draw-colour-comparison.swift <data.json> <output.png>") }
let bytes = try Data(contentsOf: URL(fileURLWithPath: arguments[1]))
let data = try JSONSerialization.jsonObject(with: bytes) as! [String: [String: Any]]
let width = 1800, height = 1080
let bitmap = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: width, pixelsHigh: height,
    bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB,
    bytesPerRow: 0, bitsPerPixel: 0)!
NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: bitmap)
NSGraphicsContext.current!.imageInterpolation = .high

func colour(_ hex: String) -> NSColor {
    let value = UInt32(hex.replacingOccurrences(of: "#", with: ""), radix: 16)!
    return NSColor(srgbRed: CGFloat((value >> 16) & 255) / 255,
        green: CGFloat((value >> 8) & 255) / 255, blue: CGFloat(value & 255) / 255, alpha: 1)
}
func rect(_ x: CGFloat, _ y: CGFloat, _ w: CGFloat, _ h: CGFloat) -> NSRect {
    return NSRect(x: x, y: CGFloat(height) - y - h, width: w, height: h)
}
func text(_ value: String, _ x: CGFloat, _ y: CGFloat, _ w: CGFloat, _ h: CGFloat,
    size: CGFloat, ink: String = "#f8fafc", bold: Bool = false, centred: Bool = false) {
    let paragraph = NSMutableParagraphStyle()
    paragraph.alignment = centred ? .center : .left
    paragraph.lineBreakMode = .byWordWrapping
    let attributes: [NSAttributedString.Key: Any] = [.font: NSFont.systemFont(ofSize: size, weight: bold ? .semibold : .regular),
        .foregroundColor: colour(ink), .paragraphStyle: paragraph]
    NSAttributedString(string: value, attributes: attributes).draw(with: rect(x, y, w, h),
        options: [.usesLineFragmentOrigin, .usesFontLeading])
}
func circle(_ x: CGFloat, _ y: CGFloat, _ radius: CGFloat, fill: String, stroke: String, lineWidth: CGFloat) {
    let path = NSBezierPath(ovalIn: rect(x - radius, y - radius, radius * 2, radius * 2))
    colour(fill).setFill(); path.fill()
    colour(stroke).setStroke(); path.lineWidth = lineWidth; path.stroke()
}
colour("#020617").setFill()
NSBezierPath(rect: NSRect(x: 0, y: 0, width: width, height: height)).fill()
let roles = ["self": "SELECTED", "parent": "PARENT", "spouse": "SPOUSE", "sibling": "SIBLING", "child": "CHILD"]
for (index, mode) in ["relationship", "person"].enumerated() {
    let left = CGFloat(20 + index * 890)
    let panel = NSBezierPath(roundedRect: rect(left, 20, 870, 990), xRadius: 18, yRadius: 18)
    colour("#0f172a").setFill(); panel.fill()
    colour("#334155").setStroke(); panel.lineWidth = 2; panel.stroke()
    text(mode == "relationship" ? "A · Relationship colours" : "B · Individual colours", left + 26, 42, 820, 45, size: 31, bold: true)
    text(mode == "relationship" ? "Same relationship, same colour" : "Each person keeps their colour as you navigate", left + 26, 88, 820, 34, size: 21, ink: "#cbd5e1")
    let nodes = data[mode]!["nodes"] as! [[String: Any]]
    let centerX = left + 435, centerY: CGFloat = 495, scale: CGFloat = 1.28
    let center = nodes.first { $0["role"] as! String == "self" }!
    let focusX = (center["x"] as! Double), focusY = (center["y"] as! Double)
    for node in nodes where node["role"] as! String != "self" {
        let x = node["x"] as! Double, y = node["y"] as! Double
        let dx = x - focusX, dy = y - focusY, length = hypot(dx, dy)
        let inset = 62 / length
        let path = NSBezierPath()
        path.move(to: NSPoint(x: centerX + CGFloat(focusX + dx * inset) * scale, y: CGFloat(height) - centerY - CGFloat(focusY + dy * inset) * scale))
        path.line(to: NSPoint(x: centerX + CGFloat(x - dx * inset) * scale, y: CGFloat(height) - centerY - CGFloat(y - dy * inset) * scale))
        colour("#94a3b8").setStroke(); path.lineWidth = 1.5 * scale; path.stroke()
    }
    for node in nodes {
        let x = centerX + CGFloat(node["x"] as! Double) * scale
        let y = centerY + CGFloat(node["y"] as! Double) * scale
        let role = node["role"] as! String
        circle(x, y, 58 * scale, fill: node["fill"] as! String, stroke: node["stroke"] as! String, lineWidth: (role == "self" ? 3 : 1.5) * scale)
        text(node["en"] as! String, x - 67, y - 25, 134, 57, size: 19, ink: "#0f172a", bold: true, centred: true)
        text(roles[role] ?? "RELATIVE", x - 64, y + 40, 128, 22, size: 12, ink: "#0f172a", bold: true, centred: true)
    }
    if mode == "relationship" {
        let roleColours = data[mode]!["roleColours"] as! [String: String]
        let labels = [("Selected", "self"), ("Parents", "parent"), ("Spouses", "spouse"), ("Siblings", "sibling"), ("Children", "child")]
        for (itemIndex, item) in labels.enumerated() {
            let x = left + 36 + CGFloat(itemIndex % 3) * 264
            let y = CGFloat(909 + (itemIndex / 3) * 40)
            circle(x, y, 10, fill: roleColours[item.1]!, stroke: "#0f172a", lineWidth: 1)
            text(item.0, x + 20, y - 13, 225, 30, size: 21)
        }
    } else {
        text("The legend lists people and their colours.", left + 30, 891, 810, 32, size: 22, ink: "#cbd5e1")
        text("Each circle also names the relationship.", left + 30, 932, 810, 32, size: 22, ink: "#cbd5e1")
    }
}
text("Palette illustration from the preview colours — not a browser screenshot. Open the HTML previews for Marathi and English names.",
    30, 1032, 1740, 36, size: 21, ink: "#cbd5e1", centred: true)
let png = bitmap.representation(using: .png, properties: [:])!
try png.write(to: URL(fileURLWithPath: arguments[2]))
print(arguments[2])
