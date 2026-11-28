#!/usr/bin/env bash
set -eo pipefail
if ! command -v mix >/dev/null && [[ -r "$HOME/.asdf/asdf.sh" ]]; then
    source "$HOME/.asdf/asdf.sh"
fi
set -u

cd "$(dirname "$0")/../.."
root=$PWD
export MIX_ENV=test
unset MIX_TEST_PARTITION
fixtures=$(mktemp -d)
trap 'rm -rf -- "$fixtures"' EXIT

# The controller tests render these pages inside Ecto sandbox transactions.
export LISTUDY_WORKSPACE_PREVIEW="$fixtures/analysis"
export LISTUDY_ANALYSIS_PREVIEW="$fixtures/analysis/overview.html"
export LISTUDY_TRAIN_PREVIEW="$fixtures/analysis/train.html"
export LISTUDY_GAMES_PREVIEW="$fixtures/analysis/games.html"
export LISTUDY_COMPARISON_PREVIEW="$fixtures/analysis/comparison.html"
export LISTUDY_STUDY_GAME_PREVIEW="$fixtures/analysis/study.html"
export LISTUDY_CHAPTERS_PREVIEW="$fixtures/chapters.html"
export LISTUDY_LIBRARY_PREVIEW="$fixtures/library.html"
export LISTUDY_LICHESS_ANALYSIS_PREVIEW="$fixtures/lichess.html"
export LISTUDY_JOURNEY_PREVIEW="$fixtures/journey"
export LISTUDY_TACTICS_PREVIEW="$fixtures/tactics"
export LISTUDY_SITE_PREVIEW="$fixtures/site"
export LISTUDY_MANAGEMENT_FIXTURES="$fixtures/management"
export LISTUDY_CREATE_FORM_PREVIEW="$fixtures/management"
export LISTUDY_MANAGEMENT_PREVIEW="$fixtures/management/edit.html"
export LISTUDY_EDITOR_FIXTURES="$fixtures/editor"
export LISTUDY_CREATE_PREVIEW="$fixtures/editor"
export LISTUDY_EDITOR_PREVIEW="$fixtures/editor/edit.html"

mkdir -p "$LISTUDY_WORKSPACE_PREVIEW" priv/static/study_pgn
mix test

cd assets
node node_modules/webpack/bin/webpack.js --mode development --stats errors-warnings
passed=0
for test in test/unit/*.cjs; do
    [[ $test == *_helper.cjs ]] && continue
    echo "Running $test"
    case "$test" in
        test/unit/chapter_promotion.cjs|test/unit/promotion_controller.cjs)
            (cd "$root" && node "assets/$test") ;;
        *) node "$test" ;;
    esac
    ((passed += 1))
done
echo "$passed JavaScript tests passed"
