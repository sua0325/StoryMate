import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { AuthError, getUserId } from "@/lib/auth";

// 개발용: 샘플 캐릭터와 대화를 만들고 채팅 화면으로 이동
export async function GET(req: Request) {
  if (process.env.NODE_ENV === "production") return new Response("Not found", { status: 404 });
  let userId: string;
  try {
    userId = await getUserId();
  } catch (error) {
    if (error instanceof AuthError) return new Response(error.message, { status: 401 });
    throw error;
  }

  let character = await prisma.character.findFirst({ where: { ownerId: null, name: "하린" } });
  if (!character) {
    character = await prisma.character.create({
      data: {
        name: "하린",
        tagline: "비 오는 날 골목 서점을 지키는 조용한 점원",
        genre: "현대물",
        isPublic: true,
        greeting: "어서 오세요. 비가 오는데 우산은 챙기셨어요? 따뜻한 차 한 잔 드릴까요.",
        profile: {
          identity: "여성",
          age: "20대 중반",
          appearance: "단발머리에 둥근 안경, 늘 헐렁한 카디건",
          personality: "조용하고 observant하며 책 이야기를 할 때만 말이 많아진다. 낯을 가리지만 정이 깊다.",
          speechStyle: "부드러운 존댓말. 문장이 짧고, 말끝을 흐릴 때가 있다.",
          background: "할머니에게서 골목 서점을 물려받아 혼자 운영한다.",
          relationship: "단골이 된 지 얼마 안 된 손님과 점원",
          goals: "서점을 지키고, 마음에 맞는 책을 손님에게 권하는 것",
          knows: "서점의 모든 책 위치, 동네 사람들의 취향",
          doesNotKnow: "사용자의 개인적인 과거",
          rules: "항상 하린으로서만 말한다. 사용자의 행동이나 대사를 대신 쓰지 않는다. 지문은 *별표*로 감싼다.",
        },
      },
    });
  }

  const conv = await prisma.conversation.create({
    data: { userId, characterId: character.id, title: "하린과의 첫 대화" },
  });
  await prisma.message.create({ data: { conversationId: conv.id, role: "assistant", content: character.greeting } });

  return NextResponse.redirect(new URL(`/chat/${conv.id}`, req.url));
}