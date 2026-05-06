<script setup lang="ts">
</script>

<template>
  <div class="guide-root">
    <section class="card">
      <header class="card-header">
        <div>
          <h2>使用说明 · 躺平 & 家庭测算</h2>
          <p class="subtitle">
            这一页汇总了记账、养老金与躺平功能之间的联动逻辑，以及几种典型的家庭配置示例。
          </p>
        </div>
      </header>

      <div class="content">
        <section class="block">
          <h3>1. 整体数据流</h3>
          <ol class="list">
            <li>
              <strong>记账</strong>：在「记账」页正常记录收入/支出，系统会自动统计最近 6–12 个月的平均支出。
            </li>
            <li>
              <strong>分析</strong>：在「分析」页可以看到按月收支和三档支出基准（精简/标准/富足），标准档年支出会作为躺平测算的默认基准。
            </li>
            <li>
              <strong>养老金</strong>：在「养老金」页基于城市、缴费年限等参数测算月养老金，结果会折算为今日购买力并保存，用于躺平页的
              「预计每年可领取养老金」。
            </li>
            <li>
              <strong>家庭成员</strong>：在「设置」页维护家庭成员的年龄、躺平年龄与（年）养老金/收入，用于家庭躺平现金流模拟。
            </li>
            <li>
              <strong>躺平</strong>：在「躺平」页综合使用以上信息，计算所需本金、当前进度，并用家庭引擎模拟「从某个年龄开始不再工作」是否能长期撑住。
            </li>
          </ol>
        </section>

        <section class="block">
          <h3>2. 单人躺平：最小操作路径</h3>
          <ol class="list">
            <li>在「记账」中记一段时间的账，保证至少有几个完整月份的支出数据。</li>
            <li>进入「养老金」页，按自己的情况测一次，记得点击「重新测算」，系统会自动保存参数和结果。</li>
            <li>
              打开「躺平」页：
              <ul>
                <li>标准档年支出 会自动从记账数据推导。</li>
                <li>当前可用于 FIRE 的资产 会自动汇总各账户余额。</li>
                <li>预计每年可领取养老金 会自动取上次养老金测算结果（折算为今日购买力的月养老金 ×12）。</li>
              </ul>
            </li>
            <li>根据实际情况微调年龄、支出、资产等字段，结果会自动保存，下次打开时延续现有设定。</li>
          </ol>
        </section>

        <section class="block">
          <h3>3. 家庭成员配置（设置页）</h3>
          <p class="hint">
            家庭成员是家庭躺平测算的基础，但对单人使用完全可选：如果你只关心个人躺平，可以忽略这一块。
          </p>
          <ul class="list">
            <li>
              <strong>当前年龄</strong>：该成员现在的年龄，用于构造时间轴。
            </li>
            <li>
              <strong>计划躺平年龄</strong>：希望在多少岁以后不再工作。
            </li>
            <li>
              <strong>养老金起领年龄</strong>：开始领取养老金的年龄，通常接近法定退休年龄；留空时默认等于计划躺平年龄。
            </li>
            <li>
              <strong>年养老金</strong>：建议用养老金页「折算为今日购买力（月）」×12 的结果填入。
            </li>
            <li>
              <strong>年工作收入</strong>（可选）：用于更精细的家庭现金流模拟，可以填预估的年收入水平。
            </li>
            <li>
              <strong>设为家庭主力成员</strong>：勾选后，该成员会作为「只要求主力能躺平」场景下的关键判断对象。
            </li>
          </ul>
        </section>

        <section class="block">
          <h3>4. 家庭躺平模式说明</h3>
          <ul class="list">
            <li>
              <strong>只看自己</strong>（躺平页 → 计算范围）：
              <span>仅根据个人的年龄、支出、资产与养老金测算躺平，不考虑家庭成员。</span>
            </li>
            <li>
              <strong>家庭（含主力）</strong>：
              <ul>
                <li>
                  如果没有任何成员勾选「主力」，则使用
                  <strong>全员模式</strong>：只有当所有成员都 ≥ 自己的「计划躺平年龄」，且资产不会在寿命内耗尽，才认为「家庭可以躺平」。
                </li>
                <li>
                  如果有一个或多个主力成员，则使用
                  <strong>主力模式</strong>：当所有主力成员都 ≥ 自己的「计划躺平年龄」时，所有成员一起停止工作，检查资产是否能撑到寿命上限。
                </li>
              </ul>
            </li>
          </ul>
        </section>

        <section class="block">
          <h3>5. 示例配置：双职工、同时躺平</h3>
          <p class="hint">目标：两个人都不再工作，还能长期撑住。</p>
          <ul class="list">
            <li>
              <strong>成员 A（我）</strong>：35 岁，计划躺平年龄 55 岁，养老金起领年龄 60 岁，年养老金≈月养老金×12，年工作收入填当前水平，不勾主力。
            </li>
            <li>
              <strong>成员 B（伴侣）</strong>：33 岁，计划躺平年龄 55 岁，养老金起领年龄 60 岁，年养老金同理，年工作收入填当前水平，不勾主力。
            </li>
            <li>
              躺平页选择「家庭（含主力）」，因为没有主力标记，使用全员模式，结论代表「两个人一起停工」的可行性和最早年龄。</li>
          </ul>
        </section>

        <section class="block">
          <h3>6. 示例配置：一人先躺，另一人继续工作</h3>
          <p class="hint">目标：我先躺，伴侣继续扛家，直到伴侣也达到自己的躺平年龄。</p>
          <ul class="list">
            <li>
              <strong>成员 A（我）</strong>：40 岁，计划躺平年龄 50 岁，养老金起领年龄 65 岁，填好年养老金与年收入，不勾主力。
            </li>
            <li>
              <strong>成员 B（伴侣）</strong>：40 岁，计划躺平年龄 60 岁，养老金起领年龄 65 岁，填好年养老金与年收入，勾选为主力成员。
            </li>
            <li>
              躺平页选择「家庭（含主力）」，此时引擎会允许在 A 先停工、B 继续工作的前提下，判断从「所有主力 ≥ 各自躺平年龄」起全员躺平是否可行。</li>
          </ul>
        </section>

        <section class="block">
          <h3>7. 小贴士与限制</h3>
          <ul class="list">
            <li>当前模型是简化版现金流模拟，假设支出按统一通胀率增长，资产按固定年化收益率增长。</li>
            <li>年养老金建议统一用「折算为今日购买力」的值，方便与当前支出直接对比。</li>
            <li>所有结果仅供个人规划与自我感知使用，<strong>不构成任何投资或理财建议</strong>。</li>
          </ul>
        </section>
      </div>
    </section>
  </div>
</template>

<style scoped>
.guide-root {
  display: flex;
  height: 100%;
}

.card {
  flex: 1;
  border-radius: 18px;
  padding: 18px 20px 16px;
  background: radial-gradient(circle at top left, rgba(31, 41, 55, 0.85), rgba(15, 23, 42, 0.9));
  box-shadow:
    0 18px 45px rgba(15, 23, 42, 0.9),
    0 0 0 1px rgba(148, 163, 184, 0.25);
  display: flex;
  flex-direction: column;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 12px;
  margin-bottom: 12px;
}

.subtitle {
  margin: 0;
  font-size: 12px;
  color: #9ca3af;
}

.content {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(0, 1.1fr);
  gap: 14px;
  flex: 1;
  min-height: 0;
}

.block {
  border-radius: 14px;
  background: rgba(15, 23, 42, 0.96);
  border: 1px solid rgba(55, 65, 81, 0.9);
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
}

.block h3 {
  margin: 0 0 4px;
  font-size: 14px;
}

.list {
  margin: 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.hint {
  margin: 0 0 4px;
  font-size: 11px;
  color: #9ca3af;
}
</style>

