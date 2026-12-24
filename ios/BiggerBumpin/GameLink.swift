import Foundation

/// The one address shape the TV prints: http://<private-IPv4>:<port>/p?<4 letters>
struct GameLink: Equatable {
    let url: URL

    init?(_ text: String) {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return nil }

        // The TV sometimes prints the scheme, sometimes not; URL(string:) needs it.
        let lower = trimmed.lowercased()
        let normalized: String
        if lower.hasPrefix("http://") {
            normalized = trimmed
        } else {
            normalized = "http://" + trimmed
        }

        guard let parsed = URL(string: normalized), parsed.scheme?.lowercased() == "http" else { return nil }
        guard parsed.user == nil, parsed.password == nil, parsed.fragment == nil else { return nil }

        let host = parsed.host ?? ""
        guard GameLink.isPrivateIPv4(host) else { return nil }
        guard parsed.path == "/p" else { return nil }

        // The tag is four letters; uppercase keeps it stable against the TV's rendering.
        guard let query = parsed.query, query.count == 4 else { return nil }
        let upper = query.uppercased()
        guard upper.allSatisfy({ $0 >= "A" && $0 <= "Z" }) else { return nil }

        // Rebuild so the tag is uppercase and nothing extra survives.
        var components = URLComponents()
        components.scheme = "http"
        components.host = host
        components.port = parsed.port
        components.path = "/p"
        components.query = upper
        guard let built = components.url else { return nil }
        url = built
    }

    /// Only IPv4 literals in the private/link-local ranges the laptop actually uses.
    private static func isPrivateIPv4(_ host: String) -> Bool {
        let parts = host.split(separator: ".", omittingEmptySubsequences: false)
        guard parts.count == 4 else { return false }
        var octets: [Int] = []
        octets.reserveCapacity(4)
        for part in parts {
            guard !part.isEmpty, part.allSatisfy({ $0.isASCII && $0.isNumber }), let value = Int(part), value >= 0, value <= 255 else {
                return false
            }
            octets.append(value)
        }
        switch octets[0] {
        case 10: return true
        case 127: return true
        case 172: return (16...31).contains(octets[1])
        case 192: return octets[1] == 168
        case 100: return (64...127).contains(octets[1])
        default: return false
        }
    }

    /// Persisted as a plain string so the last room survives an app restart.
    static var last: GameLink? {
        get {
            guard let raw = UserDefaults.standard.string(forKey: "lastGame") else { return nil }
            return GameLink(raw)
        }
        set {
            if let newValue {
                UserDefaults.standard.set(newValue.url.absoluteString, forKey: "lastGame")
            } else {
                UserDefaults.standard.removeObject(forKey: "lastGame")
            }
        }
    }
}
