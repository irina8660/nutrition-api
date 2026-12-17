export type ChatUserPayload = {
  sub: string;
  email: string;
  role: string;
};

export type ChatMessageDto = {
  id: string;
  text: string;
  createdAt: string;
  author: {
    id: string;
    name: string | null;
    email: string;
  };
};
