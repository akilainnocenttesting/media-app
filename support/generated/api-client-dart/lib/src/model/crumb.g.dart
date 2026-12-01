// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'crumb.dart';

// **************************************************************************
// CopyWithGenerator
// **************************************************************************

abstract class _$CrumbCWProxy {
  Crumb name(String name);

  Crumb path(String path);

  /// This function **does support** nullification of nullable fields. All `null` values passed to `non-nullable` fields will be ignored. You can also use `Crumb(...).copyWith.fieldName(...)` to override fields one at a time with nullification support.
  ///
  /// Usage
  /// ```dart
  /// Crumb(...).copyWith(id: 12, name: "My name")
  /// ````
  Crumb call({String name, String path});
}

/// Proxy class for `copyWith` functionality. This is a callable class and can be used as follows: `instanceOfCrumb.copyWith(...)`. Additionally contains functions for specific fields e.g. `instanceOfCrumb.copyWith.fieldName(...)`
class _$CrumbCWProxyImpl implements _$CrumbCWProxy {
  const _$CrumbCWProxyImpl(this._value);

  final Crumb _value;

  @override
  Crumb name(String name) => this(name: name);

  @override
  Crumb path(String path) => this(path: path);

  @override
  /// This function **does support** nullification of nullable fields. All `null` values passed to `non-nullable` fields will be ignored. You can also use `Crumb(...).copyWith.fieldName(...)` to override fields one at a time with nullification support.
  ///
  /// Usage
  /// ```dart
  /// Crumb(...).copyWith(id: 12, name: "My name")
  /// ````
  Crumb call({
    Object? name = const $CopyWithPlaceholder(),
    Object? path = const $CopyWithPlaceholder(),
  }) {
    return Crumb(
      name: name == const $CopyWithPlaceholder()
          ? _value.name
          // ignore: cast_nullable_to_non_nullable
          : name as String,
      path: path == const $CopyWithPlaceholder()
          ? _value.path
          // ignore: cast_nullable_to_non_nullable
          : path as String,
    );
  }
}

extension $CrumbCopyWith on Crumb {
  /// Returns a callable class that can be used as follows: `instanceOfCrumb.copyWith(...)` or like so:`instanceOfCrumb.copyWith.fieldName(...)`.
  // ignore: library_private_types_in_public_api
  _$CrumbCWProxy get copyWith => _$CrumbCWProxyImpl(this);
}

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Crumb _$CrumbFromJson(Map<String, dynamic> json) =>
    $checkedCreate('Crumb', json, ($checkedConvert) {
      $checkKeys(json, requiredKeys: const ['name', 'path']);
      final val = Crumb(
        name: $checkedConvert('name', (v) => v as String),
        path: $checkedConvert('path', (v) => v as String),
      );
      return val;
    });

Map<String, dynamic> _$CrumbToJson(Crumb instance) => <String, dynamic>{
  'name': instance.name,
  'path': instance.path,
};
