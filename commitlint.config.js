export default {
    extends: ['@commitlint/config-conventional'],
    rules: {
        'type-enum': [
            2,
            'always',
            [
                'feat',     // 新功能
                'fix',      // 修复 bug
                'docs',     // 文档变更
                'style',    // 代码格式（不影响代码运行）
                'refactor', // 重构（既不是新功能也不是 bug 修复）
                'perf',     // 性能优化
                'test',     // 测试相关
                'build',    // 构建系统或外部依赖变更
                'ci',       // CI 配置变更
                'chore',    // 其他不修改源代码的变更
                'revert',   // 回滚
            ]
        ],
        'type-case': [2, 'always', 'lower-case'],
        'type-empty': [2, 'never'],
        'subject-empty': [2, 'never'],
        'subject-full-stop': [2, 'never', '.']
    }
};
