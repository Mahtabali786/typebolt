export const APP_NAME = "TypingLab";

export const API_VERSION = "v1";

/** Every REST route is mounted below this prefix on the server and proxied by the web app. */
export const API_PREFIX = `/api/${API_VERSION}`;

/** Socket.IO path shared by server and client. */
export const SOCKET_PATH = "/socket.io";
