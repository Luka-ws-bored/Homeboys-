import { handleApiRequest, type ServerEnv } from './server/api.ts';

interface WorkerAssetsBinding {
  fetch(request: Request | string): Promise<Response>;
}

export interface WorkerEnv extends ServerEnv {
  ASSETS: WorkerAssetsBinding;
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      return handleApiRequest(request, env);
    }
    return env.ASSETS.fetch(request);
  },
};
