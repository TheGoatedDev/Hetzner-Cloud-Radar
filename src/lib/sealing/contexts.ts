// What each sealed value is bound to. Web seals and worker opens with the same string.
export const tokenContext = (connectionId: string) =>
    `hetzner-token:${connectionId}`;
export const userDataContext = (snipeId: string) => `user-data:${snipeId}`;
