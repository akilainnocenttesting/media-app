//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:copy_with_extension/copy_with_extension.dart';
import 'package:json_annotation/json_annotation.dart';

part 'crumb.g.dart';

@CopyWith()
@JsonSerializable(
  checked: true,
  createToJson: true,
  disallowUnrecognizedKeys: false,
  explicitToJson: true,
)
class Crumb {
  /// Returns a new [Crumb] instance.
  Crumb({required this.name, required this.path});

  @JsonKey(name: r'name', required: true, includeIfNull: false)
  final String name;

  @JsonKey(name: r'path', required: true, includeIfNull: false)
  final String path;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is Crumb && other.name == name && other.path == path;

  @override
  int get hashCode => name.hashCode + path.hashCode;

  factory Crumb.fromJson(Map<String, dynamic> json) => _$CrumbFromJson(json);

  Map<String, dynamic> toJson() => _$CrumbToJson(this);

  @override
  String toString() {
    return toJson().toString();
  }
}
