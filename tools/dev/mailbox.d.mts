export interface Mail {
  id: number;
  to: string[];
  subject: string;
  text: string;
  html: string;
}
export function startMailbox(ports?: { smtp?: number; http?: number }): Promise<{
  smtp: number;
  http: number;
  letters: Mail[];
  stop(): Promise<unknown>;
}>;
