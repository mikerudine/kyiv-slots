import UIKit

/// Blocky courtyard cat from the dog-walk mini-game — trots L→R on the load overlay.
final class WalkingCatView: UIView {
    private struct Palette {
        let body: UIColor
        let dark: UIColor
    }

    /// Same palettes as dogwalk `CAT_COLORS`.
    private static let palettes: [Palette] = [
        Palette(body: UIColor(red: 0.976, green: 0.451, blue: 0.086, alpha: 1), // #f97316
                dark: UIColor(red: 0.761, green: 0.255, blue: 0.047, alpha: 1)), // #c2410c
        Palette(body: UIColor(red: 0.471, green: 0.443, blue: 0.424, alpha: 1), // #78716c
                dark: UIColor(red: 0.267, green: 0.251, blue: 0.235, alpha: 1)), // #44403c
        Palette(body: UIColor(red: 0.110, green: 0.098, blue: 0.090, alpha: 1), // #1c1917
                dark: UIColor(red: 0.039, green: 0.039, blue: 0.039, alpha: 1)), // #0a0a0a
        Palette(body: UIColor(red: 0.906, green: 0.898, blue: 0.894, alpha: 1), // #e7e5e4
                dark: UIColor(red: 0.659, green: 0.635, blue: 0.620, alpha: 1)), // #a8a29e
        Palette(body: UIColor(red: 0.706, green: 0.325, blue: 0.035, alpha: 1), // #b45309
                dark: UIColor(red: 0.471, green: 0.208, blue: 0.059, alpha: 1)), // #78350f
    ]

    private var displayLink: CADisplayLink?
    private var elapsed: CFTimeInterval = 0
    private var palette = WalkingCatView.palettes[0]
    private var phase: CGFloat = 0
    /// Progress across the strip, 0…1 (wraps).
    private var progress: CGFloat = 0
    private let catScale: CGFloat = 28
    private let crossingSeconds: CFTimeInterval = 3.4

    override init(frame: CGRect) {
        super.init(frame: frame)
        isOpaque = false
        backgroundColor = .clear
        isAccessibilityElement = false
        isUserInteractionEnabled = false
        pickPalette()
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError("init(coder:) has not been implemented") }

    deinit { stop() }

    func start() {
        guard displayLink == nil else { return }
        if UIAccessibility.isReduceMotionEnabled {
            progress = 0.5
            setNeedsDisplay()
            return
        }
        pickPalette()
        progress = 0
        elapsed = 0
        phase = CGFloat.random(in: 0...(CGFloat.pi * 2))
        let link = CADisplayLink(target: self, selector: #selector(tick(_:)))
        link.add(to: .main, forMode: .common)
        displayLink = link
        setNeedsDisplay()
    }

    func stop() {
        displayLink?.invalidate()
        displayLink = nil
    }

    private func pickPalette() {
        palette = Self.palettes.randomElement() ?? Self.palettes[0]
    }

    @objc private func tick(_ link: CADisplayLink) {
        let dt = link.targetTimestamp - link.timestamp
        elapsed += dt
        progress = CGFloat(elapsed.truncatingRemainder(dividingBy: crossingSeconds) / crossingSeconds)
        let prev = CGFloat((elapsed - dt).truncatingRemainder(dividingBy: crossingSeconds) / crossingSeconds)
        if prev > progress {
            pickPalette()
            phase = CGFloat.random(in: 0...(CGFloat.pi * 2))
        }
        setNeedsDisplay()
    }

    override func draw(_ rect: CGRect) {
        guard let ctx = UIGraphicsGetCurrentContext() else { return }
        let s = catScale
        let run = sin(elapsed * 22 + Double(phase))
        let bob = abs(run) * s * 0.06

        // Horizontal travel with padding so the cat fully exits before wrap
        let pad = s * 1.1
        let travel = bounds.width + pad * 2
        let x = -pad + CGFloat(progress) * travel
        let groundY = bounds.midY + s * 0.15
        let y = groundY - bob

        // Shadow
        ctx.setFillColor(UIColor(white: 0, alpha: 0.33).cgColor)
        ctx.saveGState()
        ctx.translateBy(x: x, y: groundY + s * 0.08)
        ctx.scaleBy(x: 1, y: 0.18)
        ctx.fillEllipse(in: CGRect(x: -s * 0.55, y: -s * 0.55, width: s * 1.1, height: s * 1.1))
        ctx.restoreGState()

        ctx.saveGState()
        ctx.translateBy(x: x, y: y)
        // Face right (L→R), matching dogwalk `dir = 1`
        ctx.scaleBy(x: 1, y: 1)

        let body = palette.body.cgColor
        let dark = palette.dark.cgColor

        // Body
        ctx.setFillColor(body)
        ctx.fill(CGRect(x: -s * 0.55, y: -s * 0.45, width: s * 1.0, height: s * 0.4))
        // Head
        ctx.fill(CGRect(x: s * 0.25, y: -s * 0.75, width: s * 0.45, height: s * 0.4))
        // Ears
        ctx.setFillColor(dark)
        ctx.fill(CGRect(x: s * 0.28, y: -s * 0.95, width: s * 0.14, height: s * 0.22))
        ctx.fill(CGRect(x: s * 0.5, y: -s * 0.95, width: s * 0.14, height: s * 0.22))
        // Legs (gallop)
        let leg = CGFloat(run) * s * 0.14
        ctx.setFillColor(body)
        ctx.fill(CGRect(x: -s * 0.45, y: -s * 0.1, width: s * 0.14, height: s * 0.28 + leg))
        ctx.fill(CGRect(x: -s * 0.15, y: -s * 0.1, width: s * 0.14, height: s * 0.28 - leg))
        ctx.fill(CGRect(x: s * 0.1, y: -s * 0.08, width: s * 0.14, height: s * 0.26 - leg * 0.6))
        ctx.fill(CGRect(x: s * 0.35, y: -s * 0.08, width: s * 0.14, height: s * 0.26 + leg * 0.6))
        // Tail
        ctx.fill(CGRect(x: -s * 0.75, y: -s * 0.55 + CGFloat(run) * s * 0.08, width: s * 0.28, height: s * 0.1))
        // Belly hint
        ctx.setFillColor(UIColor(white: 0.98, alpha: 0.67).cgColor)
        ctx.fill(CGRect(x: -s * 0.2, y: -s * 0.25, width: s * 0.35, height: s * 0.12))

        ctx.restoreGState()

        // Eyes (screen space, same as dogwalk)
        drawEyes(in: ctx, at: CGPoint(x: x + s * 0.4, y: y - s * 0.55), s: s)
    }

    private func drawEyes(in ctx: CGContext, at point: CGPoint, s: CGFloat) {
        let eyeR = max(1.2, s * 0.07)
        let spread = s * 0.11
        for side in [-1.0, 1.0] as [CGFloat] {
            let ex = point.x + side * spread
            let ey = point.y
            // Soft bloom
            let bloom = CGGradient(
                colorsSpace: CGColorSpaceCreateDeviceRGB(),
                colors: [
                    UIColor(red: 0.078, green: 0.325, blue: 0.176, alpha: 0.55).cgColor,
                    UIColor(red: 0.078, green: 0.325, blue: 0.176, alpha: 0).cgColor
                ] as CFArray,
                locations: [0, 1]
            )
            if let bloom {
                ctx.drawRadialGradient(
                    bloom,
                    startCenter: CGPoint(x: ex, y: ey),
                    startRadius: 0,
                    endCenter: CGPoint(x: ex, y: ey),
                    endRadius: eyeR * 2.6,
                    options: []
                )
            }
            ctx.setFillColor(UIColor(red: 0.925, green: 0.988, blue: 0.796, alpha: 1).cgColor) // #ecfccb
            ctx.fillEllipse(in: CGRect(x: ex - eyeR * 0.55, y: ey - eyeR * 0.55, width: eyeR * 1.1, height: eyeR * 1.1))
            ctx.setFillColor(UIColor(red: 0.086, green: 0.396, blue: 0.204, alpha: 1).cgColor) // #166534
            ctx.fillEllipse(in: CGRect(x: ex - eyeR * 0.25, y: ey - eyeR * 0.25, width: eyeR * 0.5, height: eyeR * 0.5))
        }
    }
}
