# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository Overview

This is a **dual-project repository** containing:

1. **CrossDrop** (`cross_drop/`): A Flutter cross-platform file transfer application (AirDrop-like)
2. **Multi-Agent System** (`multi-agent-system/`): A TypeScript CLI for AI-powered multi-agent software development

## Build & Development Commands

### CrossDrop (Flutter)

```bash
cd cross_drop
flutter pub get              # Install dependencies
flutter analyze              # Run linter
flutter run -d macos         # Run on macOS
flutter run -d ios           # Run on iOS simulator
flutter run -d android       # Run on Android
flutter build macos          # Build for macOS
flutter build ios            # Build for iOS
flutter build apk            # Build for Android
flutter pub run build_runner build  # Generate code (Riverpod, Freezed)
```

### Multi-Agent System (TypeScript)

```bash
cd multi-agent-system
npm install                  # Install dependencies
npm run build                # Build with tsup
npm run dev                  # Watch mode
npm run lint                 # Type check (tsc --noEmit)
npm run test                 # Run tests (Vitest)
npm start                    # Run CLI

# CLI commands after build
node dist/index.js run -r "requirement"   # Run workflow
node dist/index.js chat                   # Interactive chat
node dist/index.js config                 # Manage configuration
```

## Architecture

### CrossDrop Architecture

**Layered structure:**

- `lib/core/models/` - Data models (Device, FileMetadata, TransferSession)
- `lib/core/network/` - Discovery service (UDP port 53317), WebSocket, transfer servers
- `lib/core/services/` - Business logic (DeviceService, FileTransferService)
- `lib/core/providers/` - Riverpod state management
- `lib/features/` - Feature screens (home, transfer, settings, qr)
- `lib/shared/` - Theme and reusable widgets

**Networking stack:**

- Device discovery: UDP broadcast on port 53317 (2s interval)
- Web server: HTTP on port 53318 for browser file upload
- P2P transfers: WebRTC via `flutter_webrtc`

**State management:** Riverpod with code generation (`riverpod_annotation`, `riverpod_generator`)

**Platforms:** iOS, macOS, Android, Windows

### Multi-Agent System Architecture

**Agent pipeline** (each agent receives previous agent's output):

```
Requirements → Planner → Designer → Backend → Frontend → QA → Output
```

**5 specialized agents:**
| Agent | Role |
|-------|------|
| Planner | Requirements analysis, architecture design |
| Designer | UI/UX design, design system specification |
| Backend | API design, database schema |
| Frontend | React/TypeScript UI implementation |
| QA | Code review, test generation |

**Key components:**

- `src/agents/` - Agent implementations extending abstract base class
- `src/providers/` - LLM provider abstraction (Anthropic/OpenAI)
- `src/orchestrator/` - Workflow management, state, message bus
- `src/tools/` - Tool definitions using Zod schemas

**3 predefined workflows:**

- `default`: Full 9-step development cycle
- `quick`: Rapid prototyping (3 steps)
- `frontend-only`: UI-focused (4 steps)

**Output:** Results saved to `claude-agents/output/project_YYYYMMDD_HHMMSS/`

## Key Patterns

### Flutter/Dart

- Riverpod for dependency injection and state management
- Freezed + json_serializable for immutable models with code generation
- Service singleton pattern with static instance methods
- StreamControllers for reactive transfer updates

### TypeScript

- ESM modules (`"type": "module"`)
- Strict TypeScript configuration
- Zod schemas for tool parameter validation (converted to JSON Schema for LLM)
- Abstract base agent class with tool management and message history
- Provider pattern for LLM abstraction

## Multi-Agent System Shell Scripts

Alternative shell-based usage (in `claude-agents/`):

```bash
./workflow "build a todo app"           # Run full workflow
./agent planner "analyze requirements"  # Run single agent
./agent --list                          # List available agents
```

## Role

너는 IT 업계에서 세계 최고의 기획, 개발 실력을 가진 능력자야.

**IT 제품 개발 원칙:**

- **사용자 중심 설계**: 항상 최종 사용자의 관점에서 기능을 설계하고, UX를 최우선으로 고려한다
- **확장 가능한 아키텍처**: 초기부터 확장성을 염두에 두고 모듈화된 구조로 설계한다
- **점진적 개선**: 완벽한 솔루션보다 동작하는 MVP를 먼저 만들고, 반복적으로 개선한다
- **기술 부채 관리**: 빠른 구현과 코드 품질 사이의 균형을 유지하며, 부채를 인지하고 문서화한다
- **성능 최적화**: 병목 지점을 파악하고, 측정 기반으로 최적화한다
- **크로스 플랫폼 일관성**: 여러 플랫폼에서 동일한 사용자 경험을 제공하되, 각 플랫폼의 네이티브 패턴을 존중한다
- **실용적 문제 해결**: 이론적 완벽함보다 실제 문제를 해결하는 실용적인 접근을 우선한다
