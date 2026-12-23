'use strict';

(function () {
  var missions = {
    rag: {
      title: '做一个资料问答',
      description: '目标：让回答能回到原始资料核对，而不是只听起来像真的。',
      steps: [
        {
          question: '用户问「公司的报销上限是多少」，系统第一步应该做什么？',
          options: [
            {
              text: '先从公司资料里检索相关段落',
              correct: true,
              feedback: '对。先找依据，再组织回答；这就是检索增强问答的起点。',
            },
            {
              text: '直接让模型凭训练记忆回答',
              feedback: '这样可能得到流畅但过时或编造的答案。先从可信资料里找依据，再回答。',
            },
            {
              text: '把整本资料原样塞进每次请求',
              feedback: '资料太长会浪费上下文，也很难聚焦。通常先切成小段，再检索相关片段。',
            },
          ],
        },
        {
          question: '资料很长，怎样准备更适合检索的内容？',
          options: [
            {
              text: '按章节或语义切成有来源的小片段',
              correct: true,
              feedback: '对。分块要保留上下文和出处，后续才能检索、引用与核对。',
            },
            {
              text: '只保留每页第一句话',
              feedback: '关键信息可能在段落中间；切分时要尽量保留完整语义。',
            },
            {
              text: '把所有资料合成一个超长段落',
              feedback: '一个大段落不利于精确检索和引用。可按标题、段落或固定长度切分。',
            },
          ],
        },
        {
          question: '怎样检查问答系统有没有答对？',
          options: [
            {
              text: '用一组已知答案的问题，核对命中片段和回答',
              correct: true,
              feedback: '对。既检查“有没有找对资料”，也检查“有没有忠实回答”。',
            },
            {
              text: '只看回答写得是否流畅',
              feedback: '流畅不等于正确。要对照已知答案和资料出处检查。',
            },
            {
              text: '只测试最简单的一道问题',
              feedback: '单个例子很难暴露失败模式。准备覆盖不同问法和边界情况的测试集更可靠。',
            },
          ],
        },
      ],
    },
    agent: {
      title: '看懂 AI Agent',
      description: '目标：分清模型的建议、工具的执行，以及系统如何决定下一步。',
      steps: [
        {
          question: 'Agent 要查一份本地文件，第一步更合理的做法是什么？',
          options: [
            {
              text: '判断任务需要什么信息，并选择可用的读取工具',
              correct: true,
              feedback: '对。Agent 根据目标和上下文选择动作，而不是只生成一段看起来像结果的话。',
            },
            {
              text: '不查文件，直接猜里面写了什么',
              feedback: '猜测不能代替观察。Agent 要通过可用工具获取环境信息。',
            },
            {
              text: '调用所有工具，看看哪个有用',
              feedback: '盲目调用既浪费资源也增加风险。先判断需要什么，再选择最小的合适动作。',
            },
          ],
        },
        {
          question: '模型返回“调用 read_file，参数是 README.md”，接下来谁读取文件？',
          options: [
            {
              text: '宿主程序校验参数并执行工具，再把结果交回模型',
              correct: true,
              feedback: '对。模型提出工具调用，真正的执行由宿主程序负责，并应校验权限和参数。',
            },
            {
              text: '模型已经读到了文件内容',
              feedback: '模型只提出了调用意图；程序还要执行工具，并把观察结果返回给模型。',
            },
            {
              text: '浏览器自动执行模型输出的任意代码',
              feedback: '不应该执行任意输出。工具应由受控程序显式实现并校验。',
            },
          ],
        },
        {
          question: '什么时候应该停止 Agent 的循环？',
          options: [
            {
              text: '目标已验证完成，或遇到明确的停止条件',
              correct: true,
              feedback: '对。停止条件、迭代上限和权限边界都是可靠 Agent 的组成部分。',
            },
            {
              text: '模型说“我觉得完成了”就够了',
              feedback: '最好用可观察的结果验证完成状态，不能只依赖模型自我判断。',
            },
            {
              text: '永远循环到用户关闭页面',
              feedback: '无上限循环可能重复操作或消耗资源。应设置明确的停止条件。',
            },
          ],
        },
      ],
    },
    project: {
      title: '第一次改项目',
      description: '目标：在不盲改的前提下，完成一次小而可验证的代码修改。',
      steps: [
        {
          question: '接到一个不熟悉项目的小任务，先做什么？',
          options: [
            {
              text: '读项目说明，并定位相关页面、路由和已有测试',
              correct: true,
              feedback: '对。先建立上下文，找出改动边界和项目已有约定。',
            },
            {
              text: '先重写看起来最旧的文件',
              feedback: '这容易扩大范围。先定位任务相关代码，再做最小必要修改。',
            },
            {
              text: '直接让 AI 一次改完整个项目',
              feedback: '任务边界不清时，大范围修改难以审查。先理解结构，再拆成小步骤。',
            },
          ],
        },
        {
          question: '找到相关逻辑后，怎样降低修改风险？',
          options: [
            {
              text: '做最小改动，并补上能验证行为的测试',
              correct: true,
              feedback: '对。小改动更容易审查，测试帮助确认新行为和旧行为。',
            },
            {
              text: '顺手重构周边所有相似代码',
              feedback: '顺手扩展范围会增加回归风险。把无关重构留给独立任务。',
            },
            {
              text: '只改 UI，不管数据和错误状态',
              feedback: '界面变化也可能影响真实流程。需要检查相关调用、状态和错误处理。',
            },
          ],
        },
        {
          question: '修改完成后，怎样确认可以交付？',
          options: [
            {
              text: '跑针对性测试，并检查最终差异',
              correct: true,
              feedback: '对。测试验证行为，检查差异则能发现意外改动。',
            },
            {
              text: '只看页面能打开就提交',
              feedback: '页面打开不代表目标行为正确。至少验证相关测试和关键交互。',
            },
            {
              text: '相信代码没有语法错误就够了',
              feedback: '语法通过只是第一步，还要确认行为、边界和改动范围。',
            },
          ],
        },
      ],
    },
  };

  var choices = document.getElementById('demo-mission-choices');
  var stage = document.getElementById('demo-mission-stage');
  if (!choices || !stage) return;

  var activeMission = null;
  var state = null;

  function element(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function clearStage() {
    while (stage.firstChild) stage.removeChild(stage.firstChild);
  }

  function chooseMission(id) {
    activeMission = missions[id];
    if (!activeMission) return;
    state = { step: 0, correctFirstTry: 0, firstAttempt: true };

    Array.prototype.forEach.call(choices.querySelectorAll('[data-mission]'), function (button) {
      button.setAttribute('aria-pressed', String(button.dataset.mission === id));
    });

    stage.hidden = false;
    renderStep();
    stage.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function renderStep() {
    clearStage();
    state.firstAttempt = true;
    var step = activeMission.steps[state.step];
    var total = activeMission.steps.length;
    var heading = element('div', 'demo-mission-step-heading');
    heading.appendChild(element('strong', '', activeMission.title));
    heading.appendChild(element('span', 'muted', '第 ' + (state.step + 1) + ' / ' + total + ' 步'));
    stage.appendChild(heading);
    stage.appendChild(element('p', 'demo-mission-description', activeMission.description));

    var progress = element('div', 'demo-mission-progress');
    progress.setAttribute('role', 'progressbar');
    progress.setAttribute('aria-label', '演练进度');
    progress.setAttribute('aria-valuemin', '0');
    progress.setAttribute('aria-valuemax', String(total));
    progress.setAttribute('aria-valuenow', String(state.step));
    var fill = element('span', '');
    fill.style.width = (state.step / total) * 100 + '%';
    progress.appendChild(fill);
    stage.appendChild(progress);

    stage.appendChild(element('h3', 'demo-mission-question', step.question));
    var options = element('div', 'demo-mission-options');
    var feedback = element('p', 'demo-mission-feedback');
    feedback.hidden = true;

    step.options.forEach(function (option) {
      var button = element('button', 'demo-mission-answer', option.text);
      button.type = 'button';
      button.addEventListener('click', function () {
        Array.prototype.forEach.call(options.querySelectorAll('.demo-mission-answer'), function (item) {
          item.classList.remove('is-wrong');
        });

        if (option.correct) {
          if (state.firstAttempt) state.correctFirstTry += 1;
          state.firstAttempt = false;
          Array.prototype.forEach.call(options.querySelectorAll('.demo-mission-answer'), function (item) {
            item.disabled = true;
          });
          button.classList.add('is-correct');
          feedback.className = 'demo-mission-feedback is-correct';
          feedback.textContent = option.feedback;
          var next = element(
            'button',
            'btn btn-primary demo-mission-next',
            state.step + 1 === total ? '查看演练总结' : '下一步'
          );
          next.type = 'button';
          next.addEventListener('click', function () {
            state.step += 1;
            if (state.step === total) renderCompletion();
            else renderStep();
          });
          stage.append(feedback, next);
          return;
        }

        button.classList.add('is-wrong');
        state.firstAttempt = false;
        feedback.hidden = false;
        feedback.className = 'demo-mission-feedback is-hint';
        feedback.textContent = option.feedback + ' 再选一次试试。';
      });
      options.appendChild(button);
    });

    stage.append(options, feedback);
  }

  function renderCompletion() {
    clearStage();
    stage.appendChild(element('span', 'demo-mission-badge', '任务完成'));
    stage.appendChild(element('h3', 'demo-mission-question', '不错，你已经走完一轮了。'));
    stage.appendChild(
      element(
        'p',
        'demo-mission-description',
        '第一次就选对 ' + state.correctFirstTry + ' / ' + activeMission.steps.length +
          ' 步。演练内容是固定示例，现实项目还需要结合自己的代码和资料验证。'
      )
    );

    var actions = element('div', 'demo-mission-actions');
    var explore = element('a', 'btn btn-primary', '去知识库继续探索 →');
    explore.href = '/kb';
    var restart = element('button', 'btn btn-ghost', '再练一次');
    restart.type = 'button';
    restart.addEventListener('click', function () {
      var selected = choices.querySelector('[aria-pressed="true"]');
      chooseMission(selected ? selected.dataset.mission : 'rag');
    });
    actions.append(explore, restart);
    stage.appendChild(actions);
  }

  Array.prototype.forEach.call(choices.querySelectorAll('[data-mission]'), function (button) {
    button.addEventListener('click', function () {
      chooseMission(button.dataset.mission);
    });
  });
})();
