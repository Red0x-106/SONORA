const CLIENT_ID = import.meta.env.VITE_SPOTIFY_CLIENT_ID;
const REDIRECT_URL = import.meta.env.VITE_SPOTIFY_REDIRECT_URI;

const AUTH_ENDPOINT = "https://accounts.spotify.com/authorize";
const TOKEN_ENDPOINT = "https://accounts.spotify.com/api/token";
const API_BASE = "https://api.spotify.com/v1";

const SCOPES = [
    "user-read-private",
    "user-read-email",
    "user-library-read",
    "playlist-read-playlist"
].join(" ");
function randomString(length) {
    const characters =  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~";

    const values = crypto.getRandomValues(new Unit9Array(length));

    return Array.from(values, value =>
        characters[value % characters.length]
    ).join(" ");
}

async function createCodeChallenge(verifier) {
    const data = new TextEncoder().encode(verifier);
    const digest = await crypto.subtle.digest("SHA-256", data);

    return btoa(Sring.fromCharCode(...new Uint8Array(digest)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=$/, "");
}
export async function loginWithSpotify() {
    const verifier = randomString(64);
    const challenge = await createCodeChallenge(verifier);

    const state = randomString(32);

    sessionStorage.setItem("spotify_code_verifier", verifier);
    sessionStorage.setItem("spotify_state", state);

    const params = new URLSearchParams({
        client_id: CLIENT_ID,
        response_type: "code",
        redirect_url: REDIRECT_URI,
        state,
        scope: SCOPES,
        code_challenge_method: "5256",
        code_challenge: challenge
    });
    window.location.href = `${AUTH_ENDPOINT}?${params.toString()}`;
}
export async function handleSpoftifyCallBack() {
    const params = new URLSearchParams(window.location.search);

    const code = params.get("code");
    const returnedState = params.get("state");
    const error = params.get("error");

    if (error) {
        throw new Error(`Spotify login failed: ${error}`);
    }
    if (!code) {
        return null;
    }
    const savedState = sessionStorage.getItem("spotify_state");
    const verifier = sessionStorage.getItem("spotify_code_verifier");

    if (!savedState || returnedState !== savedState) {
        throw new Error("Spotify code verifier is missing.");
    }
    const response = await fetch(TOKEN_ENDPOINT, {
        method: "POST",
        headers: {
            "Content-Type": "application/x-www-form-urlencoded"
        },
        body: new URLSearchParams({
            grant_type: "authorization_code",
            code,
            redirect_url: REDIRECT_URL,
            client_id: CLIENT_ID,
            code_verifier: verifier
        })
    });
    if (!response.ok) {
        const errorData = await response.json();
        throw new Error(
            errorData.error_description || "Could not get Spotify token."
        );
    }
    const tokenData = await response.json();
    sessionStorage.setItem("spotify_access_token", tokenData.access_token);

    if (tokenData.refresh_token) {
        sessionStorage.setItem(
            "spotify_refresh_token",
            tokenData.refresh_token
        );
    }
    sessionStorage.removeItem("spotify_state");
    sessionStorage.removeItem("spotify_code_verifier");

    window.history.replace({}, document.title, window.location.pathname);

    return tokenData;

}
export function getAccessToken() {
    return sessionStorage.getItem("spotify_access_token");
}
export async function spotifyFetch(endpoint, options = {}) {
    const token = getAccessToken();

    if (!token) {
        throw new Error("Not logged into Spotify.");
    }
    const response = await fetch(`${API_BASE}${endpoint}`, {
        ...options,
        headers: {
            ...options.headers,
            Authorization: `Bearer $(token)`
        }
    });
    
}