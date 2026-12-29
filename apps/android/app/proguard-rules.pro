# Keep generic type signatures, annotations, and Kotlin metadata for Retrofit + kotlinx.serialization
-keepattributes Signature, InnerClasses, EnclosingMethod, Exceptions, RuntimeVisibleAnnotations, RuntimeVisibleParameterAnnotations, AnnotationDefault
-keep class kotlin.Metadata { *; }

# Keep Retrofit service interface and its suspend/generic method signatures
-keep,allowobfuscation,allowshrinking interface retrofit2.Call
-keep,allowobfuscation,allowshrinking class retrofit2.Response
-keep,allowobfuscation,allowshrinking class kotlin.coroutines.Continuation
-keep interface com.notekoi.core.network.NoteKoiApi { *; }
-keepclassmembers,allowshrinking,allowobfuscation interface * {
    @retrofit2.http.* <methods>;
}

# Ignore optional Retrofit/OkHttp platform warnings
-dontwarn kotlin.Unit
-dontwarn retrofit2.**
-dontwarn okhttp3.**
-dontwarn okio.**
-dontwarn org.codehaus.mojo.animal_sniffer.IgnoreJRERequirement
-dontwarn javax.annotation.**
-dontwarn java.lang.invoke.StringConcatFactory

# kotlinx.serialization keep rules (required for generic ApiEnvelope<T> & DTO serializers)
-keepattributes *Annotation*, InnerClasses
-dontnote kotlinx.serialization.AnnotationsKt

-keepclassmembers class kotlinx.serialization.json.** {
    *** Companion;
}
-keepclasseswithmembers class kotlinx.serialization.json.** {
    kotlinx.serialization.KSerializer serializer(...);
}

-keep,includedescriptorclasses class com.notekoi.**$$serializer { *; }
-keepclassmembers class com.notekoi.** {
    *** Companion;
}
-keepclasseswithmembers class com.notekoi.** {
    kotlinx.serialization.KSerializer serializer(...);
}

# Keep ApiEnvelope and all network/model DTO classes from type erasure
-keep class com.notekoi.core.model.** { *; }
-keep class com.notekoi.core.network.** { *; }
