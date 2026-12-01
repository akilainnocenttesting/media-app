import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:news_api_client/news_api_client.dart' hide Card;
import 'package:news_design_tokens/news_design_tokens.dart';

import '../../app/router.dart';
import '../../app/window.dart';
import '../../core/models.dart';
import '../../core/network/failures.dart';
import '../../l10n/gen/strings.dart';
import '../../ui/adaptive/adaptive.dart';
import '../../ui/adaptive/tops.dart';
import '../../ui/components/basics.dart';
import '../../ui/components/picture.dart';
import '../../ui/components/skeleton.dart';
import '../../ui/states/designed.dart';
import '../../ui/tokens/news_icon.dart';
import '../../ui/tokens/news_icons.g.dart';
import '../../ui/tokens/theme.dart';
import '../content/feeds.dart';
import '../content/list_screen.dart' show Initial;
import 'search.dart';

const categoryIcons = <String, NewsIconData>{
  'newspaper': NewsIcons.newspaper,
  'landmark': NewsIcons.landmark,
  'trending-up': NewsIcons.trendingUp,
  'trophy': NewsIcons.trophy,
  'heart-pulse': NewsIcons.heartPulse,
  'graduation-cap': NewsIcons.graduationCap,
  'cpu': NewsIcons.cpu,
  'music': NewsIcons.music,
  'leaf': NewsIcons.leaf,
  'globe': NewsIcons.globe,
  'earth': NewsIcons.earth,
  'message-square-quote': NewsIcons.messageSquareQuote,
};

/// Everything there is, by section and by writer, under the search field (ADR-0049). Typing shows headlines; the
/// keyboard's search key shows results with filters and keeps the words among the recent searches on this phone.
class ExploreScreen extends ConsumerStatefulWidget {
  const ExploreScreen({super.key});

  @override
  ConsumerState<ExploreScreen> createState() => _ExploreScreenState();
}

class _ExploreScreenState extends ConsumerState<ExploreScreen> with GoesToTop {
  final _words = TextEditingController();
  final _focus = FocusNode();
  var _typed = '';

  /// The question whose results are shown; null shows the sections.
  SearchAsk? _ask;

  @override
  void initState() {
    super.initState();
    _focus.addListener(() => setState(() {}));
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final route = GoRouterState.of(context).uri;
    if (route.queryParameters['focus'] == '1') {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        _focus.requestFocus();
        GoRouter.of(context).go(route.path);
      });
    }
  }

  @override
  void dispose() {
    _words.dispose();
    _focus.dispose();
    super.dispose();
  }

  void _search(String words) {
    final q = words.trim();
    if (q.length < searchMinimum) return;
    _words.text = q;
    _focus.unfocus();
    unawaited(ref.read(recentSearchesProvider.notifier).add(q));
    setState(() {
      _typed = q;
      _ask = (_ask ?? SearchAsk(q)).copyWith(q: q);
    });
  }

  void _typing(String words) => setState(() {
    _typed = words.trim();
    if (_typed.isEmpty) _ask = null;
  });

  List<Widget> _searching() {
    final ask = _ask;
    if (ask != null && ask.q == _typed && !_focus.hasFocus) {
      return [
        SliverToBoxAdapter(
          child: Padding(
            padding: const EdgeInsets.only(bottom: NewsSpace.s2),
            child: SearchFilters(ask: ask, change: (a) => setState(() => _ask = a)),
          ),
        ),
        SearchResultsList(ask: ask, clearFilters: () => setState(() => _ask = SearchAsk(ask.q))),
      ];
    }
    if (_typed.length >= searchMinimum) return [SuggestList(_typed)];
    return [RecentList(pick: _search)];
  }

  @override
  Widget build(BuildContext context) {
    final searching = _typed.isNotEmpty || _focus.hasFocus;
    final nav = ref.watch(navigationProvider);
    final home = ref.watch(homeFeedProvider).value?.value;
    final s = Strings.of(context);
    final items = nav.value?.value;
    // A section shows its own newest picture that no tile before it shows (R4, U7; the website: facesOf).
    final faces = <String, PublicImage>{};
    if (items != null && home != null) {
      final used = <String>{};
      for (final n in items) {
        final ids = {n.id, for (final k in n.children) k.id};
        final mine = [
          for (final x in home.sections)
            if (x.category.id == n.id) ...x.results,
          ...[
            ...home.latest,
            ...home.videos,
            ...home.lead,
          ].where((r) => ids.contains(r.category.id)),
        ];
        final image =
            (mine
                    .where((r) => r.image != null && !r.isSensitive && !used.contains(r.image!.id))
                    .toList()
                  ..sort((a, b) => b.publishedAt.compareTo(a.publishedAt)))
                .firstOrNull
                ?.image;
        if (image != null) {
          faces[n.id] = image;
          used.add(image.id);
        }
      }
    }

    final people = <String, CardByline>{
      for (final Story x in [...?home?.lead, ...?home?.latest])
        for (final a in x.authors) a.id: a,
    }.values.take(12).toList();
    final columns = switch (windowOf(context)) {
      WindowClass.compact => 2,
      WindowClass.medium => 3,
      WindowClass.expanded => 4,
    };
    final scale = (MediaQuery.textScalerOf(context).scale(10) / 10).clamp(1.0, 2.0);
    return Scaffold(
      body: Shimmer(
        child: NewsScroll(
          controller: scroll,
          edge: MediaQuery.paddingOf(context).top + PlaceBar.extent,
          onRefresh: () => Future.wait([
            ref.read(navigationProvider.notifier).refresh(),
            ref.read(homeFeedProvider.notifier).refresh(),
          ]),
          header: [PlaceBar(s.navExplore)],
          slivers: [
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(
                  NewsSpace.s5,
                  NewsSpace.s2,
                  NewsSpace.s5,
                  NewsSpace.s4,
                ),
                child: NativeSearchField(
                  controller: _words,
                  focus: _focus,
                  onChanged: _typing,
                  onSubmitted: _search,
                ),
              ),
            ),
            if (searching) ..._searching(),
            if (searching && _typed.isNotEmpty)
              const SliverToBoxAdapter(child: SizedBox.shrink())
            else if (nav.hasError && items == null)
              SliverToBoxAdapter(
                child: Designed.failure(
                  context,
                  nav.error!,
                  retry: () => ref.invalidate(navigationProvider),
                  saved: nav.error is OfflineFailure ? () => const SavedRoute().go(context) : null,
                ),
              )
            else ...[
              SliverPadding(
                padding: const EdgeInsets.symmetric(horizontal: NewsSpace.s5),
                sliver: SliverGrid.builder(
                  gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                    crossAxisCount: columns,
                    mainAxisSpacing: NewsSpace.s3,
                    crossAxisSpacing: NewsSpace.s3,
                    mainAxisExtent: 112 + 24 * scale,
                  ),
                  itemCount: items?.length ?? 8,
                  itemBuilder: (context, i) => CategoryTile(items?[i], image: faces[items?[i].id]),
                ),
              ),
              if (people.isNotEmpty) ...[
                const SliverToBoxAdapter(child: SizedBox(height: NewsSpace.s10)),
                SliverToBoxAdapter(child: SectionHead(s.journalists)),
                SliverToBoxAdapter(
                  child: SingleChildScrollView(
                    scrollDirection: Axis.horizontal,
                    padding: const EdgeInsets.symmetric(horizontal: NewsSpace.s5),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        for (final a in people)
                          Padding(
                            padding: const EdgeInsets.only(right: NewsSpace.s4),
                            child: _Person(a),
                          ),
                      ],
                    ),
                  ),
                ),
              ],
            ],
          ],
        ),
      ),
    );
  }
}

class CategoryTile extends StatelessWidget {
  const CategoryTile(this.item, {super.key, this.image});

  final NavigationItem? item;
  final PublicImage? image;

  @override
  Widget build(BuildContext context) {
    final n = item;
    final c = context.colors;
    if (n == null) {
      return ClipRRect(
        borderRadius: BorderRadius.circular(NewsRadius.lg),
        child: const Bone.fill(),
      );
    }
    final ink = image == null ? c.textPrimary : OverMedia.ink;
    return Pressable(
      link: true,
      label: n.name,
      scale: 0.97,
      onTap: () => openPath(context, n.path),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(NewsRadius.lg),
        child: Stack(
          fit: StackFit.expand,
          children: [
            if (image != null) ...[
              NewsPicture(image),
              const DecoratedBox(decoration: BoxDecoration(gradient: OverMedia.fade)),
            ] else ...[
              // U7: no picture for this section yet: the brand's tint and the section's own sign, never a blank box.
              ColoredBox(color: c.brandSoft),
              Positioned(
                top: -16,
                right: -16,
                child: ExcludeSemantics(
                  child: NewsIcon(
                    categoryIcons[n.icon] ?? NewsIcons.newspaper,
                    size: 112,
                    color: c.brandText.withValues(alpha: 0.2),
                  ),
                ),
              ),
            ],
            Padding(
              padding: const EdgeInsets.all(NewsSpace.s4),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  NewsIcon(categoryIcons[n.icon] ?? NewsIcons.newspaper, size: 22, color: ink),
                  const SizedBox(height: 6),
                  Text(
                    n.name,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: context.type.headlineS.copyWith(color: ink, height: 1.15),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Person extends StatelessWidget {
  const _Person(this.author);

  final CardByline author;

  @override
  Widget build(BuildContext context) => Pressable(
    link: true,
    label: Strings.of(context).storiesBy(author.name),
    onTap: () => openPath(context, author.path),
    scale: 0.95,
    child: SizedBox(
      width: 92,
      child: Column(
        children: [
          ClipOval(child: SizedBox.square(dimension: 84, child: Initial(author.name, size: 84))),
          const SizedBox(height: NewsSpace.s2),
          Text(
            author.name,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            textAlign: TextAlign.center,
            style: context.type.caption.copyWith(color: context.colors.textPrimary, height: 1.25),
          ),
        ],
      ),
    ),
  );
}
