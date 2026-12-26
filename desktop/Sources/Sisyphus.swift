import AppKit
import WebKit
import Network
import UniformTypeIdentifiers

// The web game is served only on loopback. No Node/Python or external host is needed.
final class LocalAssetServer {
    let port: UInt16 = 4188
    private let root: URL
    private let queue = DispatchQueue(label: "sisyphus.local-assets")
    private var listener: NWListener?
    init(root: URL) { self.root = root.resolvingSymlinksInPath().standardizedFileURL }
    func start(ready: @escaping () -> Void, failed: @escaping (Error) -> Void) throws {
        let parameters = NWParameters.tcp
        parameters.requiredLocalEndpoint = .hostPort(host: "127.0.0.1", port: NWEndpoint.Port(rawValue: port)!)
        let server = try NWListener(using: parameters)
        listener = server
        server.stateUpdateHandler = { state in
            switch state {
            case .ready: DispatchQueue.main.async(execute: ready)
            case .failed(let error): DispatchQueue.main.async { failed(error) }
            default: break
            }
        }
        server.newConnectionHandler = { [weak self] connection in
            guard let self = self else { connection.cancel(); return }
            connection.start(queue: self.queue)
            self.receive(connection, accumulated: Data())
        }
        server.start(queue: queue)
    }
    func stop() { listener?.cancel(); listener = nil }
    private func receive(_ connection: NWConnection, accumulated: Data) {
        connection.receive(minimumIncompleteLength: 1, maximumLength: 16384) { [weak self] data, _, complete, error in
            guard let self = self else { connection.cancel(); return }
            let buffer = accumulated + (data ?? Data())
            if buffer.count > 16384 { self.respond(connection, status: "431 Request Header Fields Too Large", data: Data()); return }
            if let request = String(data: buffer, encoding: .utf8), request.contains("\r\n\r\n") {
                self.serve(connection, request: request)
            } else if complete || error != nil { connection.cancel() }
            else { self.receive(connection, accumulated: buffer) }
        }
    }
    private func serve(_ connection: NWConnection, request: String) {
        let parts = request.components(separatedBy: "\r\n").first?.split(separator: " ") ?? []
        guard parts.count == 3, parts[0] == "GET" || parts[0] == "HEAD" else {
            respond(connection, status: "405 Method Not Allowed", data: Data()); return
        }
        let rawPath = String(parts[1]).components(separatedBy: "?")[0]
        guard let path = rawPath.removingPercentEncoding, path.hasPrefix("/"), !path.contains("\0") else {
            respond(connection, status: "400 Bad Request", data: Data()); return
        }
        let file = root.appendingPathComponent(path == "/" ? "index.html" : String(path.dropFirst())).resolvingSymlinksInPath().standardizedFileURL
        guard file.path.hasPrefix(root.path + "/"), let data = try? Data(contentsOf: file) else {
            respond(connection, status: "404 Not Found", data: Data("Not found".utf8)); return
        }
        let types = ["mp3":"audio/mpeg", "html":"text/html; charset=utf-8", "js":"text/javascript; charset=utf-8", "mjs":"text/javascript; charset=utf-8", "css":"text/css; charset=utf-8", "svg":"image/svg+xml", "png":"image/png", "webp":"image/webp", "woff2":"font/woff2", "json":"application/json; charset=utf-8", "txt":"text/plain; charset=utf-8"]
        respond(connection, status: "200 OK", data: data, mime: types[file.pathExtension] ?? "application/octet-stream", head: parts[0] == "HEAD")
    }
    private func respond(_ connection: NWConnection, status: String, data: Data, mime: String = "text/plain", head: Bool = false) {
        let header = "HTTP/1.1 \(status)\r\nContent-Type: \(mime)\r\nContent-Length: \(data.count)\r\nConnection: close\r\nCache-Control: no-cache\r\nX-Content-Type-Options: nosniff\r\n\r\n"
        connection.send(content: Data(header.utf8) + (head ? Data() : data), completion: .contentProcessed { _ in connection.cancel() })
    }
}

final class GameWindow: NSWindow {
    override var canBecomeKey: Bool { true }
    override var canBecomeMain: Bool { true }
}

final class GameWebView: WKWebView {
    // The first click on the floating pet should reach the game even while
    // another app has focus. Preserve normal activation in the full window.
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool {
        window?.level == .floating || super.acceptsFirstMouse(for: event)
    }
}

final class AppDelegate: NSObject, NSApplicationDelegate, NSWindowDelegate, WKNavigationDelegate, WKScriptMessageHandler {
    private var window: GameWindow!
    private var webView: WKWebView!
    private var server: LocalAssetServer!
    private var mode = "full"
    private var fullFrame = NSRect(x: 80, y: 80, width: 1280, height: 800)
    private var petFrame: NSRect?
    private var ticker: Timer?
    private var nativeTickInterval: TimeInterval = 0
    private var nativeTickInFlight = false
    private var nativeTickSequence: UInt64 = 0
    private var nextLookSample: TimeInterval = 0
    private var followPointer = false
    private var lookingOutside = false
    private var activity: NSObjectProtocol?
    private var pendingImport: String?
    private let smoke = CommandLine.arguments.contains("--smoke")
    private var smokeStarted = false
    private var smokeSeedToken = ""
    private var smokeAppearance: [String:Any] = [:]
    private var smokeSuppressNativeTicks = false
    private var smokePreviousApplication: NSRunningApplication?
    private let saveKey = "sisyphus.eternal-ascent.v1"
    private let tutorialKey = "sisyphus.tutorial-preview.v4"
    private var currentSaveKey: String {
        let query = webView.url.flatMap { URLComponents(url:$0,resolvingAgainstBaseURL:false) }?.queryItems
        return query?.contains(where: { $0.name == "tutorial" && $0.value == "1" }) == true ? tutorialKey : saveKey
    }
    private func permittedSaveKey(_ value: Any?) -> String {
        if let key = value as? String, key == saveKey || key == tutorialKey { return key }
        return currentSaveKey
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        if smoke { smokePreviousApplication = NSWorkspace.shared.frontmostApplication }
        if !smoke && NSRunningApplication.runningApplications(withBundleIdentifier: "local.sisyphus.eternal-ascent").count > 1 {
            NSRunningApplication.runningApplications(withBundleIdentifier: "local.sisyphus.eternal-ascent").first(where: { $0.processIdentifier != ProcessInfo.processInfo.processIdentifier })?.activate(options: [.activateAllWindows])
            NSApp.terminate(nil); return
        }
        let config = WKWebViewConfiguration()
        if smoke { config.websiteDataStore = .nonPersistent() }
        config.userContentController.add(self, name: "sisyphus")
        config.userContentController.addUserScript(baseScript())
        config.preferences.javaScriptCanOpenWindowsAutomatically = false
        webView = GameWebView(frame: .zero, configuration: config)
        webView.navigationDelegate = self
        webView.setValue(false, forKey: "drawsBackground")
        if #available(macOS 12.0, *) { webView.underPageBackgroundColor = .clear }
        window = GameWindow(contentRect: fullFrame, styleMask: [.titled,.closable,.miniaturizable,.resizable], backing: .buffered, defer: false)
        window.title = "永恒之坡"
        window.minSize = NSSize(width: 800, height: 600)
        window.contentView = webView
        window.acceptsMouseMovedEvents = true
        window.delegate = self
        window.isReleasedWhenClosed = false
        window.backgroundColor = NSColor(calibratedRed: 0.93, green: 0.91, blue: 0.86, alpha: 1)
        window.center()
        installMenu()
        guard let root = Bundle.main.resourceURL?.appendingPathComponent("Game") else { fail("未找到内置游戏文件。"); return }
        server = LocalAssetServer(root: root)
        do {
            try server.start(ready: { [weak self] in
                guard let self = self else { return }
                self.webView.load(URLRequest(url: URL(string: "http://127.0.0.1:\(self.server.port)/?native=1")!))
                self.window.makeKeyAndOrderFront(nil)
                NSApp.activate(ignoringOtherApps: true)
            }, failed: { [weak self] error in self?.fail("无法启动本地游戏服务（端口 4188）。请关闭另一份永恒之坡或占用该端口的程序后重试。\n\(error.localizedDescription)") })
        } catch { fail(error.localizedDescription) }
    }
    private func baseScript() -> WKUserScript {
        WKUserScript(source: "window.sisyphusNative={available:true,mode:'\(mode)'};", injectionTime: .atDocumentStart, forMainFrameOnly: true)
    }
    private func jsString(_ value: String) -> String {
        let data = try! JSONSerialization.data(withJSONObject: [value])
        return String(data: data, encoding: .utf8)!.dropFirst().dropLast().description
    }
    private func installMenu() {
        let menu = NSMenu()
        let appMenu = NSMenuItem(); menu.addItem(appMenu)
        let app = NSMenu(); appMenu.submenu = app
        app.addItem(withTitle: "关于永恒之坡", action: #selector(about), keyEquivalent: "")
        app.addItem(.separator())
        app.addItem(withTitle: "退出永恒之坡", action: #selector(quit), keyEquivalent: "q")
        let viewItem = NSMenuItem(); viewItem.title = "旅程"; menu.addItem(viewItem)
        let view = NSMenu(title: "旅程"); viewItem.submenu = view
        view.addItem(withTitle: "进入桌宠模式", action: #selector(requestPet), keyEquivalent: "p")
        view.addItem(withTitle: "返回完整界面", action: #selector(requestFull), keyEquivalent: "f")
        view.addItem(.separator())
        view.addItem(withTitle: "导出存档…", action: #selector(exportSave), keyEquivalent: "s")
        view.addItem(withTitle: "导入存档…", action: #selector(importSave), keyEquivalent: "o")
        let editItem = NSMenuItem(); editItem.title = "编辑"; menu.addItem(editItem)
        let edit = NSMenu(title: "编辑"); editItem.submenu = edit
        for (title, action, key) in [("撤销",Selector(("undo:")),"z"),("剪切",#selector(NSText.cut(_:)),"x"),("复制",#selector(NSText.copy(_:)),"c"),("粘贴",#selector(NSText.paste(_:)),"v"),("全选",#selector(NSText.selectAll(_:)),"a")] { edit.addItem(withTitle: title, action: action, keyEquivalent: key) }
        for item in [app,view].flatMap({ $0.items }) { item.target = self }
        NSApp.mainMenu = menu
    }
    @objc private func about() {
        let alert = NSAlert(); alert.messageText = "永恒之坡 · 桌宠版"; alert.informativeText = "游戏在本机运行。浏览器版与桌宠版各自保存进度，可用存档导入、导出接续旅程。桌宠与完整界面共享同一份原生应用存档。"; alert.runModal()
    }
    @objc private func requestPet() { webView.evaluateJavaScript("window.dispatchEvent(new CustomEvent('sisyphus-native-request',{detail:{mode:'pet'}}))") }
    @objc private func requestFull() { setMode("full") }
    @objc private func quit() {
        webView.evaluateJavaScript("window.dispatchEvent(new Event('pagehide'))") { _,_ in NSApp.terminate(nil) }
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
    func windowShouldClose(_ sender: NSWindow) -> Bool { quit(); return false }
    func applicationWillTerminate(_ notification: Notification) {
        ticker?.invalidate(); server?.stop()
        if let activity = activity { ProcessInfo.processInfo.endActivity(activity) }
        if smoke, let previous = smokePreviousApplication, previous.processIdentifier != ProcessInfo.processInfo.processIdentifier { previous.activate(options:[.activateIgnoringOtherApps]) }
    }
    func windowDidChangeOcclusionState(_ notification: Notification) { configureNativeTicker() }
    func windowDidMiniaturize(_ notification: Notification) { configureNativeTicker() }
    func windowDidDeminiaturize(_ notification: Notification) { configureNativeTicker() }
    func applicationDidBecomeActive(_ notification: Notification) { configureNativeTicker() }
    func applicationDidResignActive(_ notification: Notification) { configureNativeTicker() }

    private var visiblePet: Bool {
        mode == "pet" && window.isVisible && !window.isMiniaturized && window.occlusionState.contains(.visible)
    }
    private func configureNativeTicker() {
        guard window != nil, webView != nil else { return }
        let interval: TimeInterval = visiblePet ? 1.0 / 30.0 : 0.5
        guard ticker == nil || abs(interval - nativeTickInterval) > 0.0001 else { return }
        ticker?.invalidate()
        nextLookSample = 0
        nativeTickInterval = interval
        let timer = Timer(timeInterval:interval,repeats:true) { [weak self] _ in self?.sendNativeTick() }
        timer.tolerance = visiblePet ? 0.002 : 0.1
        ticker = timer
        RunLoop.main.add(timer,forMode:.common)
    }
    private func petLookScript() -> String {
        // Use window-local points only. No global event taps, input history
        // or extra WebKit requests. Inside, DOM pointer events take priority.
        guard mode == "pet", followPointer else { lookingOutside = false; return "" }
        let now = ProcessInfo.processInfo.systemUptime
        guard now >= nextLookSample else { return "" }
        nextLookSample = now + 1.0 / 12.0
        let bounds = webView.bounds
        if visiblePet, !bounds.isEmpty {
            let p = webView.convert(window.mouseLocationOutsideOfEventStream, from: nil)
            if bounds.contains(p) { lookingOutside = false; return "" }
            let dx = max(0, abs(p.x - bounds.midX) - bounds.width / 2)
            let dy = max(0, abs(p.y - bounds.midY) - bounds.height / 2)
            if hypot(dx, dy) <= 1.5 * max(bounds.width, bounds.height) {
                let x = (p.x - bounds.minX) / bounds.width
                let y = (webView.isFlipped ? p.y - bounds.minY : bounds.maxY - p.y) / bounds.height
                lookingOutside = true
                return "window.dispatchEvent(new CustomEvent('sisyphus-pet-look',{detail:{x:\(x),y:\(y),active:true}}));"
            }
        }
        nextLookSample = now + 0.4
        guard lookingOutside else { return "" }
        lookingOutside = false
        return "window.dispatchEvent(new CustomEvent('sisyphus-pet-look',{detail:{x:0.5,y:0.5,active:false}}));"
    }
    private func sendNativeTick() {
        // At most one WebKit request is outstanding. JS owns the single shared elapsed-time cursor.
        guard !nativeTickInFlight, !webView.isLoading, !(smoke && smokeSuppressNativeTicks) else { return }
        nativeTickInFlight = true
        nativeTickSequence &+= 1
        let sequence = nativeTickSequence
        let tick = "window.dispatchEvent(new CustomEvent('sisyphus-native-tick',{detail:{now:Date.now()}}));"
        webView.evaluateJavaScript(petLookScript() + tick) { [weak self] _,_ in
            guard let self = self, self.nativeTickSequence == sequence else { return }
            self.nativeTickInFlight = false
        }
    }

    private func setMode(_ next: String) {
        guard next == "pet" || next == "full" else { return }
        if mode != next {
            if next == "pet" {
                fullFrame = window.frame
                window.styleMask = [.borderless]
                window.minSize = NSSize(width: 420, height: 320)
                window.level = .floating
                window.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary]
                window.backgroundColor = .clear; window.isOpaque = false; window.hasShadow = false
                let visible = (window.screen ?? NSScreen.main)?.visibleFrame ?? NSRect(x:0,y:0,width:1440,height:900)
                let frame = petFrame ?? NSRect(x:visible.maxX-440,y:visible.minY+24,width:420,height:350)
                window.setFrame(frame, display: true)
                window.isMovableByWindowBackground = true
                activity = ProcessInfo.processInfo.beginActivity(options: [.userInitiatedAllowingIdleSystemSleep], reason: "西西弗斯桌宠正在推石")
            } else {
                petFrame = window.frame
                if let activity = activity { ProcessInfo.processInfo.endActivity(activity); self.activity = nil }
                window.styleMask = [.titled,.closable,.miniaturizable,.resizable]
                window.minSize = NSSize(width:800,height:600)
                window.level = .normal; window.collectionBehavior = [.managed]
                window.backgroundColor = NSColor(calibratedRed:0.93,green:0.91,blue:0.86,alpha:1); window.isOpaque = true; window.hasShadow = true
                window.isMovableByWindowBackground = false
                window.setFrame(fullFrame, display: true)
                window.title = "永恒之坡"
            }
            mode = next
            if pendingImport == nil {
                webView.configuration.userContentController.removeAllUserScripts()
                webView.configuration.userContentController.addUserScript(baseScript())
            }
        }
        let script = "window.sisyphusNative.mode='\(next)';window.dispatchEvent(new CustomEvent('sisyphus-native-mode',{detail:{mode:'\(next)'}}));"
        webView.evaluateJavaScript(script)
        window.makeKeyAndOrderFront(nil)
        configureNativeTicker()
    }
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, message.frameInfo.request.url?.host == "127.0.0.1", message.frameInfo.request.url?.port == Int(server.port), let body = message.body as? [String:Any], let action = body["action"] as? String else { return }
        switch action {
        case "pet", "full": setMode(action)
        case "petFollow":
            followPointer = mode == "pet" && body["enabled"] as? Bool == true
            nextLookSample = 0
        case "resize":
            if mode == "pet", let height = body["height"] as? Double { var frame = window.frame; frame.size = NSSize(width:420,height:min(640,max(320,height))); window.setFrame(frame, display:true) }
        case "drag": if mode == "pet", let event = NSApp.currentEvent, NSEvent.pressedMouseButtons & 1 == 1 { window.performDrag(with:event) }
        case "close": quit()
        case "export": performExport(key:permittedSaveKey(body["key"]))
        case "import": performImport(key:permittedSaveKey(body["key"]))
        default: break
        }
    }
    @objc private func exportSave() {
        performExport(key:currentSaveKey)
    }
    private func performExport(key:String) {
        webView.evaluateJavaScript("window.dispatchEvent(new Event('pagehide'));localStorage.getItem('\(key)')") { [weak self] value, _ in
            guard let self = self, let raw = value as? String else { return }
            let panel = NSSavePanel(); panel.allowedContentTypes = [.json]; panel.nameFieldStringValue = key == self.tutorialKey ? "永恒之坡-新手体验存档.json" : "永恒之坡-桌宠存档.json"
            panel.beginSheetModal(for:self.window) { response in
                if response == .OK, let url = panel.url { do { try Data(raw.utf8).write(to:url, options:.atomic) } catch { self.fail(error.localizedDescription, terminate:false) } }
            }
        }
    }
    @objc private func importSave() {
        performImport(key:currentSaveKey)
    }
    private func performImport(key:String) {
        let panel = NSOpenPanel(); panel.allowedContentTypes = [.json]; panel.allowsMultipleSelection = false; panel.canChooseDirectories = false
        panel.beginSheetModal(for:window) { [weak self] response in
            guard let self = self, response == .OK, let url = panel.url else { return }
            do {
                guard (try url.resourceValues(forKeys:[.fileSizeKey]).fileSize ?? 100001) <= 100000 else { throw NSError(domain:"永恒之坡",code:2,userInfo:[NSLocalizedDescriptionKey:"存档文件过大，请选择游戏导出的 JSON 文件。"])}
                let data = try Data(contentsOf:url)
                guard data.count <= 100000, let raw = String(data:data,encoding:.utf8), let json = try JSONSerialization.jsonObject(with:data) as? [String:Any], let version = json["version"] as? Int, (1...4).contains(version), json["height"] is NSNumber, json["upgrades"] is [String:Any], json["talents"] is [String:Any] else { throw NSError(domain:"永恒之坡",code:1,userInfo:[NSLocalizedDescriptionKey:"请选择有效的永恒之坡 JSON 存档。导入未执行。"])}
                let alert = NSAlert(); alert.messageText = "接续这份旅程？"; alert.informativeText = "导入会替换桌宠版当前进度。可以先取消并导出当前存档。"; alert.addButton(withTitle:"导入"); alert.addButton(withTitle:"取消")
                alert.beginSheetModal(for:self.window) { response in
                    guard response == .alertFirstButtonReturn else { return }
                    self.pendingImport = raw
                    let token = UUID().uuidString
                    let script = "if(sessionStorage.getItem('sisyphus-native-import')!==\(self.jsString(token))){localStorage.setItem('\(key)',\(self.jsString(raw)));sessionStorage.setItem('sisyphus-native-import',\(self.jsString(token)));}"
                    self.webView.configuration.userContentController.addUserScript(WKUserScript(source:script,injectionTime:.atDocumentStart,forMainFrameOnly:true))
                    self.webView.reload()
                }
            } catch { self.fail(error.localizedDescription,terminate:false) }
        }
    }
    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = navigationAction.request.url else { decisionHandler(.cancel); return }
        if url.scheme == "http", url.host == "127.0.0.1", url.port == Int(server.port) { decisionHandler(.allow) }
        else { if navigationAction.navigationType == .linkActivated && ["https","http"].contains(url.scheme ?? "") { NSWorkspace.shared.open(url) }; decisionHandler(.cancel) }
    }
    func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
        // A completion from the previous page must not unlock a request belonging to the next page.
        nativeTickSequence &+= 1
        nativeTickInFlight = false
    }
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        if pendingImport != nil { pendingImport = nil; webView.configuration.userContentController.removeAllUserScripts(); webView.configuration.userContentController.addUserScript(baseScript()) }
        synchronizeModeWhenReady(attempt:0)
        if smoke && !smokeStarted { smokeStarted = true; smokeCheck(attempt:0) }
    }
    private func synchronizeModeWhenReady(attempt:Int) {
        webView.evaluateJavaScript("document.documentElement.dataset.gameReady==='true'") { [weak self] ready,_ in
            guard let self = self else { return }
            if ready as? Bool == true { self.setMode(self.mode) }
            else if attempt < 100 { DispatchQueue.main.asyncAfter(deadline:.now()+0.1) { self.synchronizeModeWhenReady(attempt:attempt+1) } }
        }
    }
    private func fail(_ message:String, terminate:Bool = true) {
        if smoke { try? Data(message.utf8).write(to:URL(fileURLWithPath:"/private/tmp/sisyphus-desktop-smoke-error.txt")); if terminate { NSApp.terminate(nil) }; return }
        let alert = NSAlert(); alert.messageText = "永恒之坡"; alert.informativeText = message; alert.runModal()
        if terminate { NSApp.terminate(nil) }
    }
    private func snapshot(_ name: String, completion:@escaping () -> Void) {
        webView.takeSnapshot(with:nil) { image,_ in
            if let image = image, let tiff = image.tiffRepresentation, let bitmap = NSBitmapImageRep(data:tiff), let png = bitmap.representation(using:.png,properties:[:]) { try? png.write(to:URL(fileURLWithPath:"/private/tmp/sisyphus-desktop-\(name).png")) }
            completion()
        }
    }
    private func smokeCheck(attempt:Int) {
        webView.evaluateJavaScript("document.documentElement.dataset.gameReady==='true'") { [weak self] ready,_ in
            guard let self = self else { return }
            guard ready as? Bool == true else { if attempt < 100 { DispatchQueue.main.asyncAfter(deadline:.now()+0.1) { self.smokeCheck(attempt:attempt+1) } } else { self.fail("Game initialization timed out") }; return }
            self.selectSmokeAppearance()
        }
    }
    private func selectSmokeAppearance() {
        // Exercise the same wardrobe controls as a player in the nonpersistent test profile.
        let source = """
        document.querySelector('#appearance-launch').click();
        document.querySelector("button[data-character='gpt-dragon']").click();
        document.querySelector('[data-match-stone]').click();
        document.querySelector('#appearance-done').click();
        const image=document.querySelector('#skin-person image');
        const href=image.getAttribute('href');
        const decoded=new Image();decoded.src=new URL(href,location.href).href;await decoded.decode();
        const viewport=document.querySelector('#skin-viewport').getBoundingClientRect();
        return JSON.stringify({character:document.querySelector('#actor').dataset.character,stone:document.querySelector('#actor').dataset.stone,href,width:decoded.naturalWidth,height:decoded.naturalHeight,visible:getComputedStyle(document.querySelector('#skin-person')).display!=='none'&&viewport.width>0&&viewport.height>0,dialogClosed:!document.querySelector('#modal').open});
        """
        webView.callAsyncJavaScript(source,arguments:[:],in:nil,in:.page) { [weak self] result in
            guard let self = self else { return }
            switch result {
            case .success(let value):
                guard let raw = value as? String, let data = raw.data(using:.utf8), let appearance = try? JSONSerialization.jsonObject(with:data) as? [String:Any] else { self.fail("Appearance smoke returned invalid data"); return }
                self.smokeAppearance = appearance
                guard appearance["character"] as? String == "gpt-dragon", appearance["stone"] as? String == "moonstone", (appearance["href"] as? String)?.contains("gpt-dragon-v2.png") == true, appearance["width"] as? Int == 2048, appearance["height"] as? Int == 768, appearance["visible"] as? Bool == true, appearance["dialogClosed"] as? Bool == true else { self.fail("Appearance smoke failed: \(raw)"); return }
                self.runSmokeMovement()
            case .failure(let error): self.fail("Appearance smoke failed: \(error.localizedDescription)")
            }
        }
    }
    private func runSmokeMovement() {
            self.snapshot("full") {
                self.webView.evaluateJavaScript("for(let i=0;i<12;i++)document.querySelector('#push').click();window.__smokeInitialHeight=Number(document.querySelector('#height').textContent.replaceAll(',',''));window.webkit.messageHandlers.sisyphus.postMessage({action:'pet'});") { _,_ in
                    DispatchQueue.main.asyncAfter(deadline:.now()+1.5) {
                        self.webView.evaluateJavaScript("JSON.stringify({ready:document.documentElement.dataset.gameReady,native:window.sisyphusNative,pet:document.body.classList.contains('pet-mode'),width:innerWidth,height:innerHeight,storage:!!localStorage.getItem('sisyphus.eternal-ascent.v1'),heightBefore:window.__smokeInitialHeight,heightAfter:Number(document.querySelector('#height').textContent.replaceAll(',','')),actorCharacter:document.querySelector('#actor').dataset.character,petCharacter:document.querySelector('#pet-shell').dataset.character,petStone:document.querySelector('#pet-shell').dataset.stone,petImage:document.querySelector('#pet-actor image')?.getAttribute('href')})") { value,error in
                            var result:[String:Any] = ["windowLevel":self.window.level.rawValue,"opaque":self.window.isOpaque,"shadow":self.window.hasShadow,"web":value ?? "", "error":error?.localizedDescription ?? ""]
                            result["mode"] = self.mode
                            result["appearance"] = self.smokeAppearance
                            let initialResult = result
                            self.snapshot("pet-opening") { self.measureSmokeAnimation(initialResult) }
                        }
                    }
                }
            }
    }
    private func measureSmokeAnimation(_ initial:[String:Any]) {
        // Return focus to the original app, just as the smoke profile does on exit.
        // Some macOS releases ignore deactivate() unless another app takes focus.
        if NSApp.isActive {
            if let previous = smokePreviousApplication, previous.processIdentifier != ProcessInfo.processInfo.processIdentifier {
                previous.activate(options:[.activateIgnoringOtherApps])
            } else { NSApp.deactivate() }
        }
        waitForSmokeFocusLoss(attempt:0) { lostFocus in
            guard lostFocus else {
                var result = initial
                result["unfocusedAnimationPassed"] = false
                result["focusError"] = "Native smoke could not establish actual application focus loss"
                self.startSmokeSummit(result)
                return
            }
            self.sampleSmokeAnimation(suppressNative:true) { baseline in
                self.sampleSmokeAnimation(suppressNative:false) { driven in
                    var result = initial
                    result["unfocusedRAFOnly"] = baseline
                    result["unfocusedNativeDriven"] = driven
                    result["unfocusedWindowVisible"] = driven["windowVisible"] as? Bool ?? false
                    result["unfocusedAnimationPassed"] = driven["windowVisible"] as? Bool == true && driven["appActive"] as? Bool == false && (driven["nativeTicks"] as? Int ?? 0) >= 35 && (driven["uniquePoses"] as? Int ?? 0) >= 20 && (driven["advanceRatio"] as? Double ?? 0) > 0.8 && (driven["advanceRatio"] as? Double ?? 0) < 1.2
                    self.smokeSuppressNativeTicks = false
                    NSApp.activate(ignoringOtherApps:true)
                    self.window.makeKeyAndOrderFront(nil)
                    self.startSmokeSummit(result)
                }
            }
        }
    }
    private func waitForSmokeFocusLoss(attempt:Int, completion:@escaping (Bool) -> Void) {
        if !NSApp.isActive { completion(true); return }
        guard attempt < 30 else { completion(false); return }
        DispatchQueue.main.asyncAfter(deadline:.now()+0.1) { self.waitForSmokeFocusLoss(attempt:attempt+1,completion:completion) }
    }
    private func sampleSmokeAnimation(suppressNative:Bool, completion:@escaping ([String:Any]) -> Void) {
        smokeSuppressNativeTicks = suppressNative
        let setup = """
        const engine=await import('/engine.js');
        window.dispatchEvent(new Event('pagehide'));
        const state=JSON.parse(localStorage.getItem('sisyphus.eternal-ascent.v1'));
        const restored=engine.loadState(JSON.stringify(state),state.lastSaved).state;
        const m={live:true,start:performance.now(),height:state.height,speed:engine.getRates(restored).speed,raf:0,native:0,poses:new Set(),changes:0,times:[],last:''};
        const skin=document.querySelector('#pet-skin-person');
        const pose=()=>[...skin.querySelectorAll('path,g,svg,image')].map(n=>['d','transform','viewBox','x','y','width','height'].map(k=>n.getAttribute(k)||'').join(',')).join('|');
        m.observer=new MutationObserver(()=>{const p=pose();if(p!==m.last){m.last=p;m.poses.add(p);m.changes++;m.times.push(performance.now());}});
        m.observer.observe(skin,{subtree:true,attributes:true,attributeFilter:['d','transform','viewBox','x','y','width','height']});
        m.onNative=()=>m.native++;window.addEventListener('sisyphus-native-tick',m.onNative);
        const frame=()=>{if(!m.live)return;m.raf++;requestAnimationFrame(frame);};requestAnimationFrame(frame);
        window.__nativeAnimationSmoke=m;return true;
        """
        webView.callAsyncJavaScript(setup,arguments:[:],in:nil,in:.page) { [weak self] result in
            guard let self = self else { return }
            if case .failure(let error) = result { self.smokeSuppressNativeTicks = false; completion(["error":error.localizedDescription]); return }
            DispatchQueue.main.asyncAfter(deadline:.now()+2.0) {
                let finish = """
                (()=>{const m=window.__nativeAnimationSmoke;m.live=false;m.observer.disconnect();window.removeEventListener('sisyphus-native-tick',m.onNative);window.dispatchEvent(new Event('pagehide'));const s=JSON.parse(localStorage.getItem('sisyphus.eternal-ascent.v1'));const seconds=(performance.now()-m.start)/1000,advanced=s.height-m.height;let maxGap=0;for(let i=1;i<m.times.length;i++)maxGap=Math.max(maxGap,m.times[i]-m.times[i-1]);return JSON.stringify({seconds,rafCallbacks:m.raf,nativeTicks:m.native,poseChanges:m.changes,uniquePoses:m.poses.size,maxPoseGapMs:maxGap,visible:!document.hidden,documentFocused:document.hasFocus(),advanced,expectedAdvance:m.speed*seconds,advanceRatio:advanced/(m.speed*seconds)});})()
                """
                self.webView.evaluateJavaScript(finish) { value,error in
                    var data:[String:Any] = [:]
                    if let raw = value as? String, let bytes = raw.data(using:.utf8), let parsed = try? JSONSerialization.jsonObject(with:bytes) as? [String:Any] { data = parsed }
                    if let error = error { data["error"] = error.localizedDescription }
                    data["appActive"] = NSApp.isActive
                    data["keyWindow"] = self.window.isKeyWindow
                    data["windowVisible"] = self.window.isVisible && self.window.occlusionState.contains(.visible)
                    data["nativeInterval"] = self.nativeTickInterval
                    completion(data)
                }
            }
        }
    }
    private func startSmokeSummit(_ initial:[String:Any]) {
        // The smoke profile is nonpersistent. Seed only that isolated WebKit store.
        let source = "const e=await import('/engine.js'),g=await import('/gear.js'),v=await import('/encounters.js');const s=e.createState(Date.now());s.height=293.7;s.totalWork=300;s.autoAscend=true;s.paused=false;g.processGearDrops(s,0,.95);v.processEncounters(s,0,.7,{chapterId:'prologue',work:300});return e.serialize(s,Date.now());"
        webView.callAsyncJavaScript(source,arguments:[:],in:nil,in:.page) { [weak self] result in
            guard let self = self else { return }
            switch result {
            case .success(let value):
                guard let raw = value as? String else { self.fail("Cross-stage smoke seed did not serialize"); return }
                // Inject on the next document, after beforeunload has saved the old live state.
                self.pendingImport = raw
                let token = UUID().uuidString
                self.smokeSeedToken = token
                let script = "const pref=JSON.parse(localStorage.getItem('sisyphus.preferences.v1')||'{}');pref.unlockGuides={'sisyphus.eternal-ascent.v1':{version:1,completed:['begin','auto','training','assistant','routes','letters','gear','gods','journey','eternal','terrain','batch']}};localStorage.setItem('sisyphus.preferences.v1',JSON.stringify(pref));if(sessionStorage.getItem('sisyphus-native-import')!==\(self.jsString(token))){localStorage.setItem('\(self.saveKey)',\(self.jsString(raw)));sessionStorage.setItem('sisyphus-native-import',\(self.jsString(token)));}"
                self.webView.configuration.userContentController.addUserScript(WKUserScript(source:script,injectionTime:.atDocumentStart,forMainFrameOnly:true))
                self.webView.reload()
                DispatchQueue.main.asyncAfter(deadline:.now()+0.2) { self.waitForSmokeSummit(initial,attempt:0) }
            case .failure(let error): self.fail("Cross-stage smoke seed failed: \(error.localizedDescription)")
            }
        }
    }
    private func waitForSmokeSummit(_ initial:[String:Any],attempt:Int) {
        webView.evaluateJavaScript("document.documentElement.dataset.gameReady==='true' && sessionStorage.getItem('sisyphus-native-import')===\(jsString(smokeSeedToken))") { [weak self] ready,_ in
            guard let self = self else { return }
            guard ready as? Bool == true else {
                if attempt < 100 { DispatchQueue.main.asyncAfter(deadline:.now()+0.1) { self.waitForSmokeSummit(initial,attempt:attempt+1) } }
                else { self.fail("Cross-stage smoke reload timed out") }; return
            }
            self.setMode("pet")
            DispatchQueue.main.asyncAfter(deadline:.now()+4.5) {
                self.webView.evaluateJavaScript("JSON.stringify({name:document.querySelector('.pet-name')?.textContent,mountain:document.querySelector('#pet-shell')?.dataset.mountain,height:Number(document.querySelector('#height').textContent.replaceAll(',','')),meterPercent:100*document.querySelector('.pet-meter i').getBoundingClientRect().width/document.querySelector('.pet-meter').getBoundingClientRect().width,pet:document.body.classList.contains('pet-mode'),modal:document.querySelector('#modal').open,road:document.querySelector('.pet-ridge')?.getAttribute('d'),actorCharacter:document.querySelector('#actor').dataset.character,petCharacter:document.querySelector('#pet-shell').dataset.character,petStone:document.querySelector('#pet-shell').dataset.stone,petImage:document.querySelector('#pet-actor image')?.getAttribute('href')})") { value,error in
                    var result = initial
                    if let raw = value as? String, let data = raw.data(using:.utf8), let detail = try? JSONSerialization.jsonObject(with:data) as? [String:Any] {
                        result["crossStage"] = detail
                        result["meterReset"] = abs((detail["meterPercent"] as? Double ?? -1) - (detail["height"] as? Double ?? 0) * 100 / 1545) < 0.1
                        result["crossStagePassed"] = detail["name"] as? String == "泰山" && detail["mountain"] as? String == "taishan" && (detail["height"] as? Double ?? 0) > 0 && detail["pet"] as? Bool == true && detail["modal"] as? Bool == false
                        result["appearancePersisted"] = detail["actorCharacter"] as? String == "gpt-dragon" && detail["petCharacter"] as? String == "gpt-dragon" && detail["petStone"] as? String == "moonstone" && (detail["petImage"] as? String)?.contains("gpt-dragon-v2.png") == true
                    } else { result["crossStagePassed"] = false }
                    if let error = error { result["error"] = error.localizedDescription }
                    let crossStageResult = result
                    self.snapshot("pet") { self.webView.reload(); DispatchQueue.main.asyncAfter(deadline:.now()+0.5) { self.verifySmokeReload(crossStageResult,attempt:0) } }
                }
            }
        }
    }
    private func verifySmokeReload(_ initial:[String:Any],attempt:Int) {
        webView.evaluateJavaScript("document.documentElement.dataset.gameReady==='true' && document.body.classList.contains('pet-mode') && window.sisyphusNative.mode==='pet'") { [weak self] ready,_ in
            guard let self = self else { return }
            if ready as? Bool != true && attempt < 100 { DispatchQueue.main.asyncAfter(deadline:.now()+0.1) { self.verifySmokeReload(initial,attempt:attempt+1) }; return }
            var result = initial; result["reloadPet"] = ready as? Bool ?? false
            self.setMode("full")
            DispatchQueue.main.asyncAfter(deadline:.now()+0.3) {
                self.webView.evaluateJavaScript("!document.body.classList.contains('pet-mode') && innerWidth>=800 && window.sisyphusNative.mode==='full' && document.querySelector('#actor').dataset.character==='gpt-dragon' && document.querySelector('#actor').dataset.stone==='moonstone'") { full,_ in
                    result["returnedFull"] = full as? Bool ?? false
                    result["fullNativeInterval"] = self.nativeTickInterval
                    self.verifyWorldUI(result)
                }
            }
        }
    }
    private func verifyWorldUI(_ initial:[String:Any]) {
        let steps:[(String,String)] = [
            ("world", """
            document.querySelector('#pause').click();
            await new Promise(r=>setTimeout(r,300));
            return {passed:innerWidth===1280&&innerHeight===800&&document.body.classList.contains('world-ui')&&!document.body.classList.contains('pet-mode')&&!document.querySelector('#world-drawer').classList.contains('is-open')&&[...document.images].some(i=>i.src.endsWith('/art/app-mark.svg')),width:innerWidth,height:innerHeight,drawer:document.body.dataset.openPanel||null};
            """),
            ("training", """
            document.querySelector('#character-interact').click();await new Promise(r=>setTimeout(r,900));
            const d=document.querySelector('#world-drawer'),r=d.getBoundingClientRect();
            return {passed:d.classList.contains('is-open')&&d.dataset.panel==='training'&&document.querySelector('#character-interact').getAttribute('aria-expanded')==='true'&&r.top>innerHeight*.35&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth,top:r.top,bottom:r.bottom,hasAssistantInside:!!d.querySelector('#assistant-panel')};
            """),
            ("assistant", """
            document.querySelector('#drawer-close').click();document.querySelector('#assistant-launch').click();await new Promise(r=>setTimeout(r,350));
            const d=document.querySelector('#world-drawer'),p=document.querySelector('#assistant-panel'),toggle=p.querySelector('[data-auto-setting=enabled]');toggle.checked=true;toggle.dispatchEvent(new Event('change',{bubbles:true}));
            return {passed:!d.classList.contains('is-open')&&!p.hidden&&!d.contains(p)&&JSON.parse(localStorage.getItem('sisyphus.preferences.v1')).automation.enabled===true,independent:!d.contains(p),enabled:toggle.checked};
            """),
            ("equipment", """
            document.querySelector('#assistant-close').click();document.querySelector('#equipment-launch').click();await new Promise(r=>setTimeout(r,350));
            const o=document.querySelector('#equipment-orbit'),slots=[...o.querySelectorAll('[data-orbit-slot]')];
            return {passed:document.querySelector('#assistant-panel').hidden&&!o.hidden&&slots.length===4&&document.querySelector('#world-drawer').dataset.panel==='gear'&&slots.every(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight}),slots:slots.map(e=>e.dataset.orbitSlot)};
            """),
            ("oracle", """
            document.querySelector('#drawer-close').click();document.querySelector('#oracle-launch').click();await new Promise(r=>setTimeout(r,350));
            const d=document.querySelector('#world-drawer'),r=d.getBoundingClientRect();
            return {passed:d.classList.contains('is-open')&&d.dataset.panel==='gods'&&r.left>innerWidth*.5&&r.right<=innerWidth&&r.bottom<=innerHeight,left:r.left,right:r.right,tasks:document.querySelectorAll('.god-card').length};
            """),
            ("map", """
            document.querySelector('#drawer-close').click();document.querySelector('#map-launch').click();await new Promise(r=>setTimeout(r,500));
            const d=document.querySelector('#modal'),m=document.querySelector('#atlas-map'),r=d.getBoundingClientRect();
            return {passed:d.open&&!!m&&r.width>innerWidth*.7&&r.height>innerHeight*.65&&r.left>=0&&r.right<=innerWidth+1,width:r.width,height:r.height};
            """),
            ("world-return", """
            document.querySelector('#close-modal').click();await new Promise(r=>setTimeout(r,250));
            return {passed:!document.querySelector('#modal').open&&!document.querySelector('#world-drawer').classList.contains('is-open')&&document.querySelector('#assistant-panel').hidden&&document.querySelector('#equipment-orbit').hidden&&!document.querySelector('#character-interact').hidden,panelsClosed:true};
            """),
            ("naiwa", """
            const q=s=>document.querySelector(s);
            q('#appearance-launch').click();
            q('button[data-character=naiwa]').click();
            q('[data-match-stone]').click();
            q('#appearance-done').click();
            q('#character-interact').click();
            await new Promise(r=>setTimeout(r,450));
            const laughing=q('#skin-naiwa').dataset.laughing==='true';
            const stone=q('#actor').dataset.stone;
            return {passed:laughing && stone==='amber' && !document.body.dataset.openPanel,stone,laughing};
            """),
            ("naiwa-pet", """
            const wait=ms=>new Promise(r=>setTimeout(r,ms)), q=s=>document.querySelector(s);
            window.webkit.messageHandlers.sisyphus.postMessage({action:'pet'});
            await wait(1650);
            const actor=q('#pet-skin-naiwa'),rested=actor.dataset.laughing==='false';
            const stone=q('#pet-boulder'),before=stone.getAttribute('transform');
            q('.pet-pause').click();
            await wait(800);
            const turns=before!==stone.getAttribute('transform');
            actor.dispatchEvent(new MouseEvent('click',{bubbles:true}));
            await wait(450);
            const sync=stone.getAttribute('transform')===q('#boulder').getAttribute('transform');
            const laughing=actor.dataset.laughing==='true'&&document.body.classList.contains('pet-mode');
            return {passed:rested && turns && sync && laughing,rested,turns,sync,laughing};
            """),
        ]
        var report:[String:Any] = [:]
        func run(_ index:Int) {
            guard index<steps.count else {
                var result=initial;result["worldUI"]=report
                result["worldUIPassed"]=report.values.allSatisfy { ($0 as? [String:Any])?["passed"] as? Bool == true }
                if let data=try? JSONSerialization.data(withJSONObject:result,options:[.prettyPrinted,.sortedKeys]) {try? data.write(to:URL(fileURLWithPath:"/private/tmp/sisyphus-desktop-smoke.json"))}
                NSApp.terminate(nil);return
            }
            let (name,source)=steps[index]
            self.webView.callAsyncJavaScript(source,arguments:[:],in:nil,in:.page) { result in
                switch result {
                case .success(let value): report[name]=value
                case .failure(let error):report[name]=["passed":false,"error":error.localizedDescription]
                }
                self.snapshot(name) { run(index+1) }
            }
        }
        run(0)
    }

}

// Original Sisyphus seal. Geometry mirrors dist/art/app-mark.svg; no raster source.
// The smaller sizes omit the corner engraving and fine stone facets for legibility.
func makeIcons(at folder: URL) throws {
    try FileManager.default.createDirectory(at:folder,withIntermediateDirectories:true)
    for size in [16,32,128,256,512] {
        for density in [1,2] {
            let pixels = size*density
            guard let bitmap = NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:pixels,pixelsHigh:pixels,bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0),let context=NSGraphicsContext(bitmapImageRep:bitmap) else { continue }
            NSGraphicsContext.saveGraphicsState();NSGraphicsContext.current=context
            let transform=NSAffineTransform();transform.scale(by:CGFloat(pixels)/64);transform.translateX(by:0,yBy:64);transform.scaleX(by:1,yBy:-1);transform.concat()
            let optical=NSAffineTransform();optical.translateX(by:pixels<=32 ? 2.5:4.5,yBy:pixels<=32 ? 2.5:4.5);optical.scale(by:pixels<=32 ? 0.92:0.86);optical.concat()
            func color(_ hex:UInt32)->NSColor { NSColor(calibratedRed:CGFloat((hex>>16)&255)/255,green:CGFloat((hex>>8)&255)/255,blue:CGFloat(hex&255)/255,alpha:1) }
            func line(_ points:[[CGFloat]],closed:Bool=false,fill:NSColor?=nil,stroke:NSColor?=nil,width:CGFloat=1) {
                let path=NSBezierPath();path.move(to:NSPoint(x:points[0][0],y:points[0][1]));for point in points.dropFirst(){path.line(to:NSPoint(x:point[0],y:point[1]))};if closed{path.close()};path.lineJoinStyle = .round;path.lineCapStyle = .round;path.lineWidth=width
                if let fill=fill{fill.setFill();path.fill()};if let stroke=stroke{stroke.setStroke();path.stroke()}
            }
            func circle(_ x:CGFloat,_ y:CGFloat,_ radius:CGFloat,_ fill:NSColor) {
                fill.setFill();NSBezierPath(ovalIn:NSRect(x:x-radius,y:y-radius,width:radius*2,height:radius*2)).fill()
            }
            let paper=color(0xf0ddb1),gold=color(0xe4c98a),bronze=color(0xaa8e58)
            let seal=NSBezierPath(roundedRect:NSRect(x:2,y:2,width:60,height:60),xRadius:14,yRadius:14)
            NSGradient(starting:color(0x2b4840),ending:color(0x152b28))?.draw(in:seal,angle:45)
            if pixels>32 {
                let rim=NSBezierPath(roundedRect:NSRect(x:2.75,y:2.75,width:58.5,height:58.5),xRadius:13.25,yRadius:13.25)
                bronze.setStroke();rim.lineWidth=1.5;rim.stroke()
                let corners:[[[CGFloat]]]=[[[10,16],[10,11],[15,11]],[[49,11],[54,11],[54,16]],[[54,49],[54,54],[49,54]],[[15,54],[10,54],[10,49]]]
                for points in corners { line(points,stroke:bronze.withAlphaComponent(0.65),width:1.2) }
            }
            line([[10,50.5],[55,34.5],[55,39.5],[10,55.5]],closed:true,fill:color(0xab8650))
            line([[10,50.5],[55,34.5]],stroke:paper,width:pixels<=32 ? 2.5:2)
            circle(41,26.5,12.5,gold)
            let curl=NSBezierPath();curl.move(to:NSPoint(x:47,y:19.5))
            curl.curve(to:NSPoint(x:34.1,y:28),controlPoint1:NSPoint(x:41,y:15.8),controlPoint2:NSPoint(x:32.6,y:21.1))
            curl.curve(to:NSPoint(x:48,y:29.6),controlPoint1:NSPoint(x:35.5,y:34.3),controlPoint2:NSPoint(x:44.9,y:35.3))
            if pixels>32 { curl.curve(to:NSPoint(x:43.5,y:24),controlPoint1:NSPoint(x:50,y:25.9),controlPoint2:NSPoint(x:46.6,y:22.3)) }
            color(0x7c6339).setStroke();curl.lineWidth=pixels<=32 ? 2:1.6;curl.lineCapStyle = .round;curl.stroke()
            if pixels>32 { let facets:[[[CGFloat]]]=[[[37,15.5],[40.3,19.7]],[[51,30.5],[46.9,29.4]],[[35,35],[38,31.2]]];for points in facets {line(points,stroke:color(0xc2a568))} }
            circle(22.2,29,pixels<=32 ? 3:2.8,paper)
            let weight:CGFloat=pixels<=32 ? 3.5:3
            line([[23,31.4],[23.5,34]],stroke:paper,width:weight)
            line([[23.5,34],[19.8,41],[26.6,44.1],[24.9,47.4]],stroke:paper,width:weight)
            line([[20,41],[12.9,49.1]],stroke:paper,width:weight)
            line([[23.4,34],[28.5,35.5],[31.4,31.4]],stroke:paper,width:weight)
            if pixels>32 {
                line([[25.4,34],[28.4,29],[29.7,28.2]],stroke:paper,width:3)
                line([[21.6,36.6],[17.8,42.2],[23,43.7],[25.2,37.4]],closed:true,fill:color(0xb8794a))
            }
            NSGraphicsContext.restoreGraphicsState()
            if let data=bitmap.representation(using:.png,properties:[:]){try data.write(to:folder.appendingPathComponent("icon_\(size)x\(size)\(density==2 ? "@2x" : "").png"))}
        }
    }
}
if CommandLine.arguments.count >= 3 && CommandLine.arguments[1] == "--iconset" {
    try makeIcons(at:URL(fileURLWithPath:CommandLine.arguments[2]))
} else {
    let app = NSApplication.shared
    let delegate = AppDelegate()
    app.delegate = delegate
    app.setActivationPolicy(.regular)
    app.run()
}
