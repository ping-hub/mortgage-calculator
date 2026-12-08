/* Build prompt
 * 房贷计算器 —— 面向中国用户的个人房贷计算工具。
 *
 * 风格参照银行APP的"贷款计算器"工具页:克制、数据密集、不花哨。背景浅灰(#f5f6f8),
 * 卡片白底(#fff)+细边框(#e3e6ea)+圆角,主色用稳重的蓝(#2f5fb3,银行常用色),
 * 商贷用蓝色标识、公积金贷用绿色(#1f8a5a)标识以便区分组合贷的两部分。
 * 不使用渐变、不使用装饰性大色块、不使用emoji,文字全部用句子大小写(中文无需顾虑此项但保持克制)。
 *
 * 顶部为页面标题"房贷计算器" + 三个功能的Tab切换:
 * 1. 「贷款计算器」— 主计算器:输入商贷/公积金贷/组合贷完整信息(本金、利率、年限、还款方式、起贷日期),
 *    生成含逐月明细(期数/还款年月/月供/本金/利息/剩余本金)的完整还款表,金额精确到分。
 * 2. 「提前还款试算」— 独立小工具:不依赖第1个tab的数据,直接输入"当前剩余本金+剩余期数+利率+还款方式",
 *    选择"缩短年限/减少月供/变更还款方式"三种策略之一做试算,支持在试算结果基础上连续滚动追加下一次提前还款,
 *    每次追加都展示新的剩余本金、剩余期数、节省利息、新明细表。
 * 3. 「周期提前还款Plus」— 按年或自定义月份周期,自动重复触发提前还款,展示每次触发记录和最终节省效果对比。
 *
 * 所有金额展示统一用¥+千分位+两位小数(如 ¥1,234,567.89),所有长还款明细表默认折叠只显示前12行,
 * 可展开查看全部(避免360期表格一次性撑爆页面)。
 *
 * 第一屏即进入「贷款计算器」tab,并预填合理的示例数据(100万商贷+60万公积金贷,30年期,
 * 利率参考当前市场常见水平),让用户点击"生成还款计划"立即看到真实效果,而不是空白表单。
 */
import React, { useState } from 'react';
import { TabBar, theme } from './components/shared';
import { MainCalculator } from './components/MainCalculator';
import { PrepaymentCalculator } from './components/PrepaymentCalculator';
import { RecurringPrepaymentCalculator } from './components/RecurringPrepaymentCalculator';

type TabKey = 'main' | 'prepayment' | 'recurring';

export const App = () => {
    const [tab, setTab] = useState<TabKey>('main');

    return (
        <div
            style={{
                minHeight: '100vh',
                backgroundColor: theme.bg,
                fontFamily:
                    '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "PingFang SC", "Microsoft YaHei", sans-serif',
            }}
        >
            <div style={{ maxWidth: '920px', margin: '0 auto', padding: '28px 20px 60px' }}>
                <h1
                    style={{
                        fontSize: '20px',
                        fontWeight: 700,
                        color: theme.text,
                        margin: '0 0 18px',
                    }}
                >
                    房贷计算器
                </h1>

                <div style={{ marginBottom: '20px' }}>
                    <TabBar
                        tabs={[
                            { key: 'main', label: '贷款计算器' },
                            { key: 'prepayment', label: '提前还款试算' },
                            { key: 'recurring', label: '周期提前还款 Plus' },
                        ]}
                        active={tab}
                        onChange={(k) => setTab(k as TabKey)}
                    />
                </div>

                {tab === 'main' && <MainCalculator />}
                {tab === 'prepayment' && <PrepaymentCalculator />}
                {tab === 'recurring' && <RecurringPrepaymentCalculator />}
            </div>
        </div>
    );
};

export default App;
