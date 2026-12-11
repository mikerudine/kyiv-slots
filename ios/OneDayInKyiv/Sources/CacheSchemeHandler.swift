import Foundation
import UniformTypeIdentifiers
import WebKit

/// Serves files from `OfflineCacheManager` under `onedayinkyiv://cache/...`.
final class CacheSchemeHandler: NSObject, WKURLSchemeHandler {
    private let lock = NSLock()
    private var stoppedTasks = NSHashTable<AnyObject>.weakObjects()

    func webView(_ webView: WKWebView, start urlSchemeTask: WKURLSchemeTask) {
        guard let url = urlSchemeTask.request.url else {
            urlSchemeTask.didFailWithError(URLError(.badURL))
            return
        }

        let relative = Self.relativePath(from: url)
        guard let fileURL = OfflineCacheManager.shared.localFileURL(forRelativePath: relative)
                ?? OfflineCacheManager.shared.localFileURL(forRelativePath: relative + "/index.html") else {
            finish(urlSchemeTask, url: url, status: 404, mime: "text/plain; charset=utf-8", body: Data("Offline file not found.".utf8))
            return
        }

        do {
            let data = try Data(contentsOf: fileURL)
            let mime = Self.mimeType(for: fileURL)
            finish(urlSchemeTask, url: url, status: 200, mime: mime, body: data)
        } catch {
            if !isStopped(urlSchemeTask) {
                urlSchemeTask.didFailWithError(error)
            }
        }
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: WKURLSchemeTask) {
        lock.lock()
        stoppedTasks.add(urlSchemeTask)
        lock.unlock()
    }

    private func isStopped(_ task: WKURLSchemeTask) -> Bool {
        lock.lock()
        defer { lock.unlock() }
        return stoppedTasks.contains(task)
    }

    private func finish(_ task: WKURLSchemeTask, url: URL, status: Int, mime: String, body: Data) {
        if isStopped(task) { return }
        let headers: [String: String] = [
            "Content-Type": mime,
            "Content-Length": String(body.count),
            "Accept-Ranges": "none",
            "Cache-Control": "public, max-age=3600",
            "Access-Control-Allow-Origin": "*",
        ]
        guard let response = HTTPURLResponse(
            url: url,
            statusCode: status,
            httpVersion: "HTTP/1.1",
            headerFields: headers
        ) else {
            task.didFailWithError(URLError(.badServerResponse))
            return
        }
        if isStopped(task) { return }
        task.didReceive(response)
        if isStopped(task) { return }
        task.didReceive(body)
        if isStopped(task) { return }
        task.didFinish()
    }

    private static func relativePath(from url: URL) -> String {
        var path = url.path
        if path.hasPrefix("/") { path.removeFirst() }
        if path.isEmpty { return "menu/index.html" }
        if path.hasSuffix("/") {
            return path + "index.html"
        }
        let ext = (path as NSString).pathExtension
        if ext.isEmpty {
            return path + "/index.html"
        }
        return path
    }

    private static func mimeType(for fileURL: URL) -> String {
        let ext = fileURL.pathExtension.lowercased()
        switch ext {
        case "html", "htm": return "text/html; charset=utf-8"
        case "js", "mjs": return "text/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json": return "application/json; charset=utf-8"
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        case "webp": return "image/webp"
        case "svg": return "image/svg+xml"
        case "gif": return "image/gif"
        case "mp3": return "audio/mpeg"
        case "wav": return "audio/wav"
        case "woff": return "font/woff"
        case "woff2": return "font/woff2"
        default:
            if #available(iOS 14.0, *) {
                if let type = UTType(filenameExtension: ext), let mime = type.preferredMIMEType {
                    return mime
                }
            }
            return "application/octet-stream"
        }
    }
}
