import XCTest

final class CarteTests: XCTestCase {
    let board = XCUIApplication(bundleIdentifier: "com.apple.springboard")

    func shot(_ name: String) {
        let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        a.name = name; a.lifetime = .keepAlways; add(a)
    }
    func tap(_ label: String, _ line: UInt = #line) {
        let b = board.buttons[label].firstMatch
        XCTAssertTrue(b.waitForExistence(timeout: 15), "bouton absent : \(label)\n" + board.debugDescription, line: line)
        b.tap()
        Thread.sleep(forTimeInterval: 2)
    }
    func press(_ s: String) { XCUIDevice.shared.perform(NSSelectorFromString(s)) }

    func testParcours() {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launch()
        XCTAssertTrue(app.staticTexts["Banc"].waitForExistence(timeout: 20))
        Thread.sleep(forTimeInterval: 3)
        press("pressLockButton"); Thread.sleep(forTimeInterval: 2)
        XCUIDevice.shared.press(.home); Thread.sleep(forTimeInterval: 3)
        shot("0-ecran")
        let allow = board.buttons.matching(NSPredicate(format: "label IN {'Allow', 'Autoriser'}")).firstMatch
        if allow.exists { allow.tap(); Thread.sleep(forTimeInterval: 1) }
        shot("1-repos")
        tap("Repas"); shot("2-repas")
        tap("Biberon"); shot("3-biberon")
        let t = Date()
        let drop = board.buttons.matching(NSPredicate(format: "label CONTAINS '120'")).firstMatch
        XCTAssertTrue(drop.waitForExistence(timeout: 10)); drop.tap()
        let ok = board.staticTexts["Biberon noté"].waitForExistence(timeout: 12)
        print("CONFIRMATION biberon:", ok, Date().timeIntervalSince(t)); shot("4-confirmation")
        let back = board.buttons["Couche"].waitForExistence(timeout: 12)
        print("RETOUR au repos:", back, Date().timeIntervalSince(t)); Thread.sleep(forTimeInterval: 1); shot("5-retour")
        XCTAssertTrue(ok && back, "la carte doit confirmer puis revenir au repos")
        tap("Couche"); shot("6-couche")
        board.buttons["Les deux"].firstMatch.tap()
        let noted = board.staticTexts["Couche notée"].waitForExistence(timeout: 12); shot("7-couche-notee")
        let still = board.buttons["Repas"].waitForExistence(timeout: 12)
        print("CONFIRMATION couche:", noted, "carte toujours là:", still)
        XCTAssertTrue(noted && still, "la couche doit être confirmée et la carte rester")
        tap("Repas"); let g = Date(); tap("Sein G")
        XCTAssertTrue(board.staticTexts["Sein gauche"].waitForExistence(timeout: 12))
        print("MINUTEUR sein:", Date().timeIntervalSince(g)); shot("8-minuteur")
    }
}
