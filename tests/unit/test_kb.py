"""知识库检索：分词、索引、查询、出处。"""

from __future__ import annotations

from app.services.kb import KBDoc, KBIndex, _distill, build_kb_index, parse_chapters, tokenize


def test_tokenize_mixed_chinese_and_latin() -> None:
    assert tokenize("什么是 Agent") == ["什么", "么是", "agent"]
    assert tokenize("RAG 检索") == ["rag", "检索"]
    assert tokenize("python-beautifulsoup") == ["python-beautifulsoup"]


def test_tokenize_drops_stopwords_and_short_latin() -> None:
    assert "是" not in tokenize("这是什么")
    assert "a" not in tokenize("just a test")


def _sample_docs() -> list[KBDoc]:
    return [
        KBDoc(
            kind="chapter",
            title="什么是 Agent",
            body="Agent 是能自主规划步骤、调用工具并逐步完成任务的智能体程序。",
            source="chapter1.md",
            topic="chapter1",
            section="什么是 Agent",
        ),
        KBDoc(
            kind="term",
            title="RAG",
            body="检索增强生成：先从知识库检索相关内容，再让模型基于检索结果作答。",
            source="terms.json",
            topic="RAG 检索增强",
            definition="检索增强生成：先从知识库检索相关内容，再让模型基于检索结果作答。",
            analogy="开卷考试：先翻书找到原文，再照着原文作答。",
            pitfalls="检索到的内容质量决定答案质量，别指望它纠正错误资料。",
        ),
        KBDoc(
            kind="link",
            title="langchain-ai/langchain",
            body="RAG 组件最全的框架",
            source="curated_links.json",
            topic="RAG 检索增强",
            url="https://github.com/langchain-ai/langchain",
        ),
    ]


def test_search_returns_ranked_hits() -> None:
    index = KBIndex(_sample_docs())
    hits = index.search("什么是 Agent", limit=5)
    assert hits
    top = hits[0]
    assert top.kind == "chapter"
    assert top.title == "什么是 Agent"
    assert top.source == "chapter1.md"
    assert "Agent" in top.snippet


def test_search_kind_aware() -> None:
    index = KBIndex(_sample_docs())
    hits = index.search("RAG", limit=5)
    kinds = {h.kind for h in hits}
    assert "term" in kinds
    assert "link" in kinds
    by_kind = {h.kind: h for h in hits}
    assert by_kind["link"].url == "https://github.com/langchain-ai/langchain"


def test_search_returns_structured_term_explanation() -> None:
    index = KBIndex(_sample_docs())
    term = next(hit for hit in index.search("RAG", limit=5) if hit.kind == "term")

    result = term.to_dict()
    assert result["definition"].startswith("检索增强生成")
    assert result["analogy"].startswith("开卷考试")
    assert result["pitfalls"].startswith("检索到的内容质量")


def test_search_drops_chapters_with_only_incidental_body_matches() -> None:
    docs = _sample_docs() + [
        KBDoc(
            kind="chapter",
            title="上下文：Agent 的眼睛",
            body="用户消息可能包含通过 RAG 动态检索引入的外部知识。",
            source="chapter1.md",
            topic="AI Agent 入门",
        ),
        KBDoc(
            kind="link",
            title="unrelated/project",
            body="RAG integration for fine-tuning",
            source="curated_links.json",
            topic="模型微调",
            url="https://github.com/example/project",
        ),
    ]

    titles = [hit.title for hit in KBIndex(docs).search("RAG 是什么", limit=10)]

    assert "上下文：Agent 的眼睛" not in titles
    assert "unrelated/project" not in titles
    assert "RAG" in titles


def test_next_steps_only_returns_concepts_in_local_index() -> None:
    docs = _sample_docs() + [
        KBDoc(
            kind="term",
            title="Embedding（向量化）",
            body="将文本映射成向量，支持语义搜索。",
            source="terms.json",
            topic="向量与检索",
        ),
        KBDoc(
            kind="term",
            title="向量数据库",
            body="专门存储向量并做近邻搜索的数据库。",
            source="terms.json",
            topic="向量与检索",
        ),
        KBDoc(
            kind="term",
            title="分块（Chunking）",
            body="把长文档切成适合检索的小段。",
            source="terms.json",
            topic="RAG 检索增强",
        ),
        KBDoc(
            kind="chapter",
            title="自动化评估方法",
            body="通过自动化评估比较检索和回答质量。",
            source="chapter7.md",
            topic="Agent 的评估",
        ),
    ]
    index = KBIndex(docs)

    titles = [step["title"] for step in index.next_steps("RAG")]

    assert titles == [
        "Embedding（向量化）",
        "向量数据库",
        "分块（Chunking）",
        "自动化评估方法",
    ]
    assert all(step["title"] in {doc.title for doc in docs} for step in index.next_steps("RAG"))


def test_popular_questions_only_use_existing_terms() -> None:
    index = KBIndex(_sample_docs())

    assert index.popular_questions() == [{"question": "RAG 是什么？", "query": "RAG"}]


def test_snippet_selects_relevant_complete_sentence() -> None:
    body = "本节先讨论 Agent 的上下文。RAG 先检索资料，再让模型基于资料回答。"

    snippet = KBIndex._snippet(body, {"rag"}, width=220)

    assert snippet == "RAG 先检索资料，再让模型基于资料回答。"


def test_chapter_search_uses_a_short_prose_summary(tmp_path) -> None:
    book_dir = tmp_path / "book"
    book_dir.mkdir()
    (book_dir / "chapter1.md").write_text(
        "# RAG 入门\n"
        "## RAG 查询流程\n"
        "RAG 的查询流程是先检索与问题相关的内容，再把内容交给模型生成答案。\n"
        "检索到的片段应当与问题相关，才能帮助模型减少幻觉。\n"
        "```python\n"
        "results = retriever.search(query)\n"
        "```\n",
        encoding="utf-8",
    )

    docs = parse_chapters(tmp_path)
    hit = KBIndex(docs).search("RAG", limit=1)[0]

    assert hit.snippet == "RAG 的查询流程是先检索与问题相关的内容，再把内容交给模型生成答案。"
    assert len(hit.snippet) <= 110
    assert "retriever.search" not in hit.snippet
    assert hit.detail == "检索到的片段应当与问题相关，才能帮助模型减少幻觉。"


def test_chapter_summary_skips_transitional_sentences(tmp_path) -> None:
    book_dir = tmp_path / "book"
    book_dir.mkdir()
    (book_dir / "chapter1.md").write_text(
        "# AI Agent\n"
        "## ReAct 循环\n"
        "了解了 Agent 的三大组件后，一个自然的问题是：它们如何协同工作？\n"
        "ReAct 循环就是将 LLM、上下文和工具串联起来的核心机制——让我们看看它如何运行。\n"
        "Agent 执行任务的核心模式叫做 ReAct（Reasoning + Acting）。\n",
        encoding="utf-8",
    )

    hit = KBIndex(parse_chapters(tmp_path)).search("ReAct 循环", limit=1)[0]

    assert hit.snippet == "ReAct 循环就是将 LLM、上下文和工具串联起来的核心机制。"


def test_chapter_summary_prefers_section_lead_over_later_examples() -> None:
    lines = [
        "智能体化 RAG 把知识检索变成 Agent 可以自主调用的工具。",
        *["后续内容会补充不同场景下的实现细节。" for _ in range(8)],
        "智能体化 RAG 的核心是把检索交给 Agent 自主规划。",
    ]

    summary = _distill(lines, "智能体化 RAG")

    assert summary == "智能体化 RAG 把知识检索变成 Agent 可以自主调用的工具。"


def test_detail_contains_only_content_beyond_the_preview() -> None:
    body = (
        "RAG 的检索结果会作为生成答案的依据。" + "甲" * 90 + "。"
        + "切块大小会影响召回是否完整。" + "乙" * 90 + "。"
        + "评估时还要检查回答是否有资料支持。"
    )
    preview = KBIndex._snippet(body, {"rag"}, width=220)
    detail = KBIndex._detail(body, {"rag"})

    assert preview
    assert detail == "评估时还要检查回答是否有资料支持。"


def test_search_empty_query_returns_nothing() -> None:
    index = KBIndex(_sample_docs())
    assert index.search("") == []
    assert index.search("的") == []  # 全是停用词


def test_overview_groups_chapters_and_topics() -> None:
    index = KBIndex(_sample_docs())
    overview = index.overview()
    assert any(ch["file"] == "chapter1.md" for ch in overview["chapters"])
    assert "RAG 检索增强" in overview["links_topics"]


def test_build_kb_index_accepts_missing_dirs() -> None:
    from pathlib import Path

    index = build_kb_index(Path("不存在"), Path("也不存在"))
    assert index.docs == []
    assert index.search("任何") == []

def test_answer_returns_term_card_and_link() -> None:
    """首页本地问答：命中名词卡 + 一条最相关开源项目 + 章节。"""
    index = KBIndex(_sample_docs())
    body = index.answer("RAG 是什么")
    assert body["query"] == "RAG 是什么"
    assert body["terms"], "应命中名词卡"
    card = body["terms"][0]
    assert card["term"] == "RAG"
    assert card["topic"] == "RAG 检索增强"
    assert card["definition"]
    assert card["analogy"]
    assert card["pitfalls"]
    assert body["link"]["url"] == "https://github.com/langchain-ai/langchain"
    assert isinstance(body["chapters"], list)
    assert body["total"] >= 2


def test_answer_empty_query_is_empty() -> None:
    index = KBIndex(_sample_docs())
    body = index.answer("的")  # 全是停用词
    assert body["terms"] == []
    assert body["chapters"] == []
    assert body["link"] is None
    assert body["total"] == 0


def test_terms_filtered_by_topic() -> None:
    index = KBIndex(_sample_docs())
    cards = index.terms("RAG 检索增强")
    assert [card["term"] for card in cards] == ["RAG"]
    assert index.terms("不存在的主题") == []
    assert len(index.terms()) == 1  # 不传主题时返回全部名词卡
