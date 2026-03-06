
import { GoogleGenAI, Type } from "@google/genai";
import { Topic, ScriptResult, ScriptScene } from "../types";

const getAI = () => new GoogleGenAI({ apiKey: process.env.API_KEY || "" });

export const generateHealthTopics = async (): Promise<Topic[]> => {
  const ai = getAI();
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: "시니어(노인)를 위한 유튜브 채널 주제 10가지를 추천해줘. 주제는 '노인 건강', '정부의 노인 복지 혜택 및 정책', '시니어 일상 및 생활 팁' 세 가지 분야를 골고루 포함해야 해. 특히 정부 보조금, 일자리 사업, 연금 정보 등 실질적인 복지 혜택에 대한 주제를 반드시 포함해줘. 각 주제는 제목과 짧은 설명(한 문장)을 포함해야 해.",
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            id: { type: Type.STRING },
            title: { type: Type.STRING },
            description: { type: Type.STRING },
          },
          required: ["id", "title", "description"],
        },
      },
    },
  });

  return JSON.parse(response.text || "[]");
};

export const generateScriptWithSearch = async (topicTitle: string): Promise<ScriptResult> => {
  const ai = getAI();
  const response = await ai.models.generateContent({
    model: "gemini-3-pro-preview",
    contents: `주제: "${topicTitle}"에 대해 인터넷에서 최신 정보를 검색해서 약 3분 분량의 유튜브 영상 스크립트를 작성해줘. 
    만약 주제가 정부 복지나 제도에 관한 것이라면, 가장 최근의 공식 정책이나 신청 방법 등을 상세히 포함해줘.
    스크립트는 다음 형식을 따라야 해:
    1. 전체 요약
    2. 5~6개의 장면(Scene)으로 구분. 각 장면은 시간대(timestamp), 제목, 내용(나레이션), 그리고 해당 장면에 어울리는 이미지 생성을 위한 상세한 영어 프롬프트(imagePrompt)를 포함할 것.
    3. 근거가 된 출처 리스트.`,
    config: {
      tools: [{ googleSearch: {} }],
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          topic: { type: Type.STRING },
          fullScript: { type: Type.STRING },
          scenes: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                timestamp: { type: Type.STRING },
                title: { type: Type.STRING },
                content: { type: Type.STRING },
                imagePrompt: { type: Type.STRING, description: "Detailed English prompt for image generation" },
              },
              required: ["timestamp", "title", "content", "imagePrompt"],
            },
          },
        },
        required: ["topic", "fullScript", "scenes"],
      },
    },
  });

  const parsed = JSON.parse(response.text || "{}");
  const sources = response.candidates?.[0]?.groundingMetadata?.groundingChunks?.map((chunk: any) => ({
    title: chunk.web?.title || "출처",
    uri: chunk.web?.uri || "#",
  })) || [];

  return { ...parsed, sources };
};

export const generateImageForScene = async (prompt: string): Promise<string> => {
  const ai = getAI();
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash-image',
    contents: {
      parts: [
        { text: `Create a high-quality, professional, warm-toned illustration suitable for a senior lifestyle and welfare education video. The image should look clean and trustworthy: ${prompt}` },
      ],
    },
    config: {
      imageConfig: {
        aspectRatio: "16:9",
      },
    },
  });

  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      return `data:image/png;base64,${part.inlineData.data}`;
    }
  }
  return "https://picsum.photos/1600/900";
};
