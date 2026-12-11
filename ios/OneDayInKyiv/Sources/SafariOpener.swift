import UIKit

enum SafariOpener {
    /// Opens http(s) links in the system Safari app (not an in-app browser).
    /// Required for charity / donate links under App Store Guideline 3.2.2.
    static func open(_ url: URL, from presenter: UIViewController) {
        guard let scheme = url.scheme?.lowercased(), scheme == "http" || scheme == "https" else {
            return
        }
        UIApplication.shared.open(url, options: [:], completionHandler: nil)
    }
}
