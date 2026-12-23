import XCTest

final class CarteTests: XCTestCase {
    let board = XCUIApplication(bundleIdentifier: "com.apple.springboard")
    let app = XCUIApplication()

    func shot(_ name: String) {
        let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        a.name = name; a.lifetime = .keepAlways; add(a)
    }
    func press(_ s: String) { XCUIDevice.shared.perform(NSSelectorFromString(s)) }
    func button(_ label: String) -> XCUIElement { board.buttons[label].firstMatch }

    func tap(_ label: String, line: UInt = #line) {
        let b = button(label)
        if !b.waitForExistence(timeout: 6) { XCUIDevice.shared.press(.home) }   // l'écran s'est éteint : on le rallume
        XCTAssertTrue(b.waitForExistence(timeout: 10), "bouton absent : \(label)\n" + board.debugDescription, line: line)
        print("TOUCHER", label)
        b.tap()
    }
    func sees(_ text: String, wait: TimeInterval = 30, line: UInt = #line) {
        let t = Date()
        let ok = board.staticTexts[text].waitForExistence(timeout: wait)
        print("VU", text, ok, String(format: "%.1f s", Date().timeIntervalSince(t)))
        XCTAssertTrue(ok, "texte absent : \(text)\n" + board.debugDescription, line: line)
    }
    func idle(line: UInt = #line) { sees("Dernier repas il y a", line: line); XCTAssertTrue(button("Dodo").waitForExistence(timeout: 5), line: line) }

    // Une seule carte à l'écran après chaque changement : iOS ne doit pas en montrer une deuxième en bannière
    var doubles: [String] = []
    func single(_ label: String, after: String) {
        _ = button(label).waitForExistence(timeout: 90)
        var most = 0
        for i in 0..<6 {
            let n = board.buttons.matching(NSPredicate(format: "label == %@", label)).count
            most = max(most, n)
            if i == 0 || n > 1 { shot("cartes-\(after)-\(i)") }
            Thread.sleep(forTimeInterval: 0.4)
        }
        print("CARTES", after, most)
        if most != 1 { doubles.append(after) }
    }

    func testParcours() {
        continueAfterFailure = false
        // Sur un Mac de GitHub chargé, iOS renonce parfois à lancer le widget la première fois : on recommence
        for i in 1...5 {
            app.launch()
            XCTAssertTrue(app.staticTexts["Banc"].waitForExistence(timeout: 60))
            Thread.sleep(forTimeInterval: 2)
            print("ETAT", i, app.staticTexts["etat"].label); shot("0-app")
            press("pressLockButton"); Thread.sleep(forTimeInterval: 1.5)
            XCUIDevice.shared.press(.home); Thread.sleep(forTimeInterval: 2)
            let shown = board.staticTexts["Dernier repas il y a"].waitForExistence(timeout: 40)
            print("CARTES premier affichage", i, shown)
            if shown { break }
            XCUIDevice.shared.press(.home); app.terminate()
        }
        let allow = board.buttons.matching(NSPredicate(format: "label IN {'Allow', 'Autoriser'}")).firstMatch
        if allow.waitForExistence(timeout: 5) { allow.tap() }
        idle(); sees("Biberon 120 ml"); shot("1-repos")

        // Aller et retour sans rien enregistrer
        tap("Repas"); sees("Nouveau repas", wait: 120); shot("2-repas")   // premier toucher : iOS relance l'app, très lent sur un Mac de GitHub
        tap("Biberon"); sees("Quelle quantité a bu Léa ?"); Thread.sleep(forTimeInterval: 1.2); shot("3-biberon")
        tap("120 ml"); sees("Biberon noté"); shot("4-biberon-note"); idle(); sees("Biberon 120 ml"); shot("5-retour")

        for (label, sub) in [("Pipi", "Pipi · à l'instant"), ("Selles", "Selles · à l'instant"), ("Les deux", "Pipi et selles · à l'instant")] {
            tap("Couche"); sees("Qu'y avait-il ?")
            tap(label); sees("Couche notée"); sees(sub); shot("6-" + label); idle()
        }

        tap("Repas"); tap("Sein G"); single("Arrêter", after: "sein"); sees("Sein gauche"); shot("7-sein")
        tap("Changer de sein"); sees("Sein droit")
        tap("Arrêter"); single("Dodo", after: "arret"); idle()
        tap("Repas"); tap("Sein D"); sees("Sein droit"); tap("Arrêter"); idle()
        tap("Dodo"); single("Réveil", after: "dodo"); sees("Sommeil"); shot("8-dodo"); tap("Réveil"); single("Dodo", after: "reveil"); idle(); sees("Sein droit"); shot("9-fin")

        // Serveur muet : chaque saisie doit attendre dans la file, une seule fois
        Thread.sleep(forTimeInterval: 45)
        app.activate()
        let file = app.staticTexts["file"]
        XCTAssertTrue(file.waitForExistence(timeout: 20)); Thread.sleep(forTimeInterval: 1)
        print("FILE", file.label)
        // Dans l'ordre des touchers : un arrêt rangé avant son départ laisserait un minuteur ouvert
        let got = file.label.replacingOccurrences(of: "file:", with: "").split(separator: ",").map(String.init)
        let want = ["log-feed.bottle-120", "log-diaper-p", "log-diaper-s", "log-diaper-ps", "start-feed.breast-left", "stop--", "start-feed.breast-right", "stop--",
                    "start-feed.breast-right", "stop--", "start-sleep-", "stop--"]
        XCTAssertEqual(got, want)
        XCTAssertEqual(doubles, [], "carte absente ou affichée deux fois")
        // La carte n'a jamais été remplacée : c'est la même Activité du début à la fin
        let same = app.staticTexts["meme"].label
        print("CARTES", same)
        XCTAssertEqual(same, "meme:true")

        // L'autre parent lance un sommeil : la carte le montre, et le bouton arrête bien ce sommeil-là
        app.buttons["Distant"].tap()
        XCTAssertTrue(app.staticTexts["distant:ok"].waitForExistence(timeout: 10), app.staticTexts["dernier"].label)
        press("pressLockButton"); Thread.sleep(forTimeInterval: 1.5)
        XCUIDevice.shared.press(.home)
        single("Réveil", after: "distant"); sees("Sommeil"); shot("10-distant")
        // Au repos, le dernier repas est celui noté par l'autre parent, pas celui que l'app connaissait
        tap("Réveil"); idle(); sees("Biberon 90\u{00a0}ml"); shot("11-distant-fin")
        tap("Couche"); tap("Pipi"); sees("Couche notée"); idle(); sees("Biberon 90\u{00a0}ml")
        Thread.sleep(forTimeInterval: 25)
        app.activate(); Thread.sleep(forTimeInterval: 2)
        print("FILE", app.staticTexts["file"].label)
        XCTAssertTrue(app.staticTexts["file"].label.hasSuffix("start-sleep-,stop--,stop--,log-diaper-p"), app.staticTexts["file"].label)
        XCTAssertEqual(app.staticTexts["arret"].label, "arret:sommeil-de-l-autre")
        XCTAssertEqual(doubles, [], "carte absente ou affichée deux fois")
    }
}
