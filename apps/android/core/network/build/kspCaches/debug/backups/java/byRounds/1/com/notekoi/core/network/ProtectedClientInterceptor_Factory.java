package com.notekoi.core.network;

import dagger.internal.DaggerGenerated;
import dagger.internal.Factory;
import dagger.internal.QualifierMetadata;
import dagger.internal.ScopeMetadata;
import javax.annotation.processing.Generated;

@ScopeMetadata("javax.inject.Singleton")
@QualifierMetadata
@DaggerGenerated
@Generated(
    value = "dagger.internal.codegen.ComponentProcessor",
    comments = "https://dagger.dev"
)
@SuppressWarnings({
    "unchecked",
    "rawtypes",
    "KotlinInternal",
    "KotlinInternalInJava",
    "cast",
    "deprecation"
})
public final class ProtectedClientInterceptor_Factory implements Factory<ProtectedClientInterceptor> {
  @Override
  public ProtectedClientInterceptor get() {
    return newInstance();
  }

  public static ProtectedClientInterceptor_Factory create() {
    return InstanceHolder.INSTANCE;
  }

  public static ProtectedClientInterceptor newInstance() {
    return new ProtectedClientInterceptor();
  }

  private static final class InstanceHolder {
    private static final ProtectedClientInterceptor_Factory INSTANCE = new ProtectedClientInterceptor_Factory();
  }
}
